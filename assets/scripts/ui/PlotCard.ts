import { Button, HorizontalTextAlignment, Label, Node, Sprite, tween, UITransform, Vec3 } from 'cc';
import { AdaptManager } from '../core/AdaptManager';
import { AudioManager } from '../core/AudioManager';
import { GameState, PlotState } from '../core/GameState';
import { GameData } from '../data/GameData';
import { applyPanelSprite, drawBox, hexColor, loadSprite, makeLabel, makeNode, makeProgressBar, UIArt, UITheme } from './UIHelper';

export class PlotCard {
    readonly root: Node;
    readonly index: number;
    readonly mode: 'dryland' | 'chengnan';

    private bgSprite: Sprite;
    private borderNode: Node;
    private cropSprite: Sprite;
    private lockNode: Node;
    private lockCostLbl: Label;
    private emptyLbl: Label;
    private waterIcon: Node;
    private fertBadge: Node;
    private pestBadge: Node;
    private pestLbl: Label;
    private timePill: Node;
    private timeLbl: Label;
    private readyBadge: Node;
    private progBar: { root: Node; setProgress: (r: number) => void };

    private lastStage = '';
    private lastTime = '';
    private lastAfford = -1;
    private lastCost = -1;
    private lastWatered = -1;
    private lastFert = -1;
    private lastPest = '';
    private pulsePhase = 0;
    private cropBaseY = 24;

    constructor(parent: Node, index: number, mode: 'dryland' | 'chengnan', w: number, h: number) {
        this.index = index;
        this.mode = mode;
        const compact = mode === 'chengnan';

        this.root = makeNode(`Plot_${mode}_${index}`, w, h, parent);

        if (compact) {
            const shadowNode = makeNode('Shadow', w + 4, h + 4, this.root);
            shadowNode.setPosition(0, -3, 0);
            drawBox(shadowNode, w + 4, h + 4, '#2A1D1040', '#00000000', 10, 0);
        }

        const bgNode = makeNode('TileBG', w, h, this.root);
        this.bgSprite = bgNode.addComponent(Sprite);
        this.bgSprite.sizeMode = Sprite.SizeMode.CUSTOM;

        this.borderNode = makeNode('Border', w, h, this.root);

        const btn = this.root.addComponent(Button);
        btn.transition = Button.Transition.SCALE;
        btn.zoomScale = 0.94;
        this.root.on(Button.EventType.CLICK, () => this.onPressed());

        const pScale = compact ? 1 : Math.max(0.75, Math.min(1.0, w / 194));
        const cropSize = compact ? 50 : Math.round(Math.min(102, Math.min(w, h) * 0.86));
        this.cropBaseY = compact ? 6 : Math.round(26 * pScale);
        const cropNode = makeNode('Crop', cropSize, cropSize, this.root);
        cropNode.setPosition(0, this.cropBaseY, 0);
        this.cropSprite = cropNode.addComponent(Sprite);
        this.cropSprite.sizeMode = Sprite.SizeMode.CUSTOM;

        if (compact) {
            const lockW = w - 10;
            this.lockNode = makeNode('LockPill', lockW, 36, this.root);
            applyPanelSprite(this.lockNode, UIArt.CARD_PARCHMENT, true);
            const lockIcon = makeNode('LockIc', 14, 14, this.lockNode);
            lockIcon.setPosition(0, 7, 0);
            loadSprite(lockIcon.addComponent(Sprite), UIArt.ICON_PADLOCK, false);
            this.lockCostLbl = makeLabel(this.lockNode, '', 13, UITheme.COL_WOOD_DARK, lockW - 4, 20, HorizontalTextAlignment.CENTER);
            this.lockCostLbl.node.setPosition(0, -9, 0);
        } else {
            // Matching 01_main_farm.jpg: charming golden padlock + crisp outlined price directly over wildflower bed
            const lockIcSz = Math.round(36 * pScale);
            const lockFont = Math.max(14, Math.round(16 * pScale));
            this.lockNode = makeNode('LockPill', w - 20, h - 16, this.root);
            const lockIcon = makeNode('LockIc', lockIcSz, lockIcSz, this.lockNode);
            lockIcon.setPosition(0, Math.round(10 * pScale), 0);
            loadSprite(lockIcon.addComponent(Sprite), UIArt.ICON_PADLOCK, false);
            this.lockCostLbl = makeLabel(this.lockNode, '', lockFont, '#FFFDF7', w - 20, 24, HorizontalTextAlignment.CENTER, false, '#3D2410', 2.0);
            this.lockCostLbl.node.setPosition(0, -Math.round(19 * pScale), 0);
        }

        this.emptyLbl = makeLabel(this.root, compact ? '+' : '', compact ? 16 : 14, '#FFFDF7', w - 24, 24, HorizontalTextAlignment.CENTER, false, '#462A15', 1.8);
        this.emptyLbl.node.setPosition(0, compact ? 0 : 4, 0);

        const waterSz = compact ? 14 : Math.round(23 * pScale);
        this.waterIcon = makeNode('WaterIc', waterSz, waterSz, this.root);
        this.waterIcon.setPosition(compact ? (-w / 2 + 14) : (w / 2 - Math.round(38 * pScale)), compact ? (h / 2 - 14) : (h / 2 - Math.round(34 * pScale)), 0);
        loadSprite(this.waterIcon.addComponent(Sprite), 'textures/svg/ui_drop');

        this.fertBadge = makeNode('Fert', 26, 22, this.root);
        this.fertBadge.setPosition(-w / 2 + Math.round(34 * pScale), h / 2 - Math.round(26 * pScale), 0);
        drawBox(this.fertBadge, 26, 22, '#4C9A52', '#E6F5C9', 7, 1.2);
        makeLabel(this.fertBadge, '肥', 13, '#FFFDF0', 22, 18, HorizontalTextAlignment.CENTER);

        this.pestBadge = makeNode('Pest', compact ? 46 : 70, 22, this.root);
        this.pestBadge.setPosition(0, 2, 0);
        drawBox(this.pestBadge, compact ? 46 : 70, 22, '#B84A39', '#FFE0B2', 7, 1.2);
        this.pestLbl = makeLabel(this.pestBadge, '虫', 13, '#FFFFFF', compact ? 42 : 66, 18, HorizontalTextAlignment.CENTER);

        // Matching 01_main_farm.jpg: compact warm-wood timer pill centered on the bottom wooden rim
        const pillW = compact ? 48 : Math.round(88 * pScale);
        const pillH = compact ? 18 : Math.round(23 * pScale);
        this.timePill = makeNode('TimePill', pillW, pillH, this.root);
        this.timePill.setPosition(compact ? (w / 2 - 26) : 0, compact ? (h / 2 - 12) : (-h / 2 + Math.round(16 * pScale)), 0);
        drawBox(this.timePill, pillW, pillH, '#5C381CE8', '#E5B868', Math.round(pillH / 2), 1.5);
        this.timeLbl = makeLabel(this.timePill, '', compact ? 12 : Math.max(13, Math.round(14 * pScale)), '#FFFDF5', pillW - 4, pillH, HorizontalTextAlignment.CENTER, false, '#3A2110', 1.2);

        this.progBar = makeProgressBar(this.root, compact ? (w - 14) : Math.round(72 * pScale), compact ? 5 : 5, compact ? '#56E8DF' : '#EFA43A', '#3D2410');
        this.progBar.root.setPosition(0, compact ? (-h / 2 + 8) : (-h / 2 + Math.round(29 * pScale)), 0);

        const readyW = compact ? 52 : Math.round(92 * pScale);
        const readyH = compact ? 21 : Math.round(26 * pScale);
        this.readyBadge = makeNode('Ready', readyW, readyH, this.root);
        this.readyBadge.setPosition(0, compact ? (-h / 2 + 12) : (-h / 2 + Math.round(16 * pScale)), 0);
        applyPanelSprite(this.readyBadge, UIArt.BTN_GOLD, true);
        makeLabel(this.readyBadge, compact ? '收!' : '★ 收获', compact ? 12 : Math.max(13, Math.round(15 * pScale)), '#FFFDF7', readyW - 6, readyH - 2, HorizontalTextAlignment.CENTER, false, '#6E3C0C', 1.6);

        // Fix Bug #1: Always hide all dynamic status overlays by default on construction
        this.cropSprite.node.active = false;
        this.lockNode.active = false;
        this.emptyLbl.node.active = false;
        this.waterIcon.active = false;
        this.fertBadge.active = false;
        this.pestBadge.active = false;
        this.timePill.active = false;
        this.readyBadge.active = false;
        this.progBar.root.active = false;
    }

    private getPlot(): PlotState {
        if (this.mode === 'chengnan') return GameState.S.paddy_plots[this.index];
        return GameState.S.plots[this.index];
    }

    private getSoilTier(): number {
        if (this.mode !== 'dryland' || !GameState.S) return 0;
        const bi = Math.max(0, Math.min(GameData.BLOCK_COUNT - 1, GameState.S.active_block));
        return Math.max(0, Math.min(2, GameState.S.blocks[bi].soil_tier || 0));
    }

    private onPressed(): void {
        AdaptManager.vibrateLight();
        tween(this.root)
            .to(0.06, { scale: new Vec3(1.06, 0.92, 1) })
            .to(0.07, { scale: new Vec3(0.97, 1.04, 1) })
            .to(0.08, { scale: new Vec3(1, 1, 1) })
            .start();

        const p = this.getPlot();
        if (this.mode === 'chengnan') {
            if (!p.unlocked) GameState.unlockPaddyPlot(this.index);
            else if (p.crop === '') GameState.plantPaddy(this.index);
            else if (p.ready) GameState.harvestPaddy(this.index);
            else {
                AudioManager.playClick();
                GameState.emit('toast_requested', '水田天生润泽，静候水系灵草成熟～', 'info');
            }
            return;
        }

        if (!p.unlocked) GameState.unlockPlot(this.index);
        else if (p.pest) GameState.curePest(this.index);
        else if (p.crop === '') GameState.plant(this.index);
        else if (p.ready) GameState.harvest(this.index);
        else if (!p.watered) GameState.water(this.index);
        else if (!p.fertilized && GameState.S.level >= GameData.FERTILIZER_UNLOCK_LEVEL) GameState.fertilizePlot(this.index);
        else {
            AudioManager.playClick();
            GameState.emit(
                'toast_requested',
                p.fertilized ? '已浇水施肥，静候丰收咯～' : '已经浇过水啦，Lv.3 后可施灵肥提产',
                'info'
            );
        }
    }

    refresh(): void {
        if (!GameState.S) return;
        const p = this.getPlot();
        if (!p) return;
        const tier = this.getSoilTier();
        let stage = 'L';
        if (p.unlocked) {
            if (p.crop === '') stage = `E:T${tier}`;
            else if (p.ready) stage = `R:${p.crop}:T${tier}`;
            else {
                const ratio = p.t / Math.max(0.1, p.need);
                stage = `${ratio < 0.45 ? 'S0' : 'S1'}:${p.crop}:${p.watered ? 'W' : 'D'}:T${tier}`;
            }
        }

        if (stage !== this.lastStage) {
            this.lastStage = stage;
            this.lastTime = '';
            this.lastAfford = -1;
            this.lastCost = -1;
            this.lastWatered = -1;
            this.lastFert = -1;
            this.lastPest = '__reset__';
            this.applyStyle(p, tier);
        }

        if (p.unlocked && p.crop !== '' && !p.ready) {
            this.progBar.setProgress(p.t / Math.max(0.1, p.need));
            let tTxt = GameData.fmtTime(p.need - p.t);
            if (p.pest) tTxt = '慢 ' + tTxt;
            if (tTxt !== this.lastTime) {
                this.lastTime = tTxt;
                this.timeLbl.string = tTxt;
            }
            const wInt = p.watered ? 1 : 0;
            if (wInt !== this.lastWatered) {
                this.lastWatered = wInt;
                this.waterIcon.active = p.watered && this.mode !== 'chengnan';
            }
            const fInt = p.fertilized ? 1 : 0;
            if (fInt !== this.lastFert) {
                this.lastFert = fInt;
                this.fertBadge.active = p.fertilized && this.mode === 'dryland';
            }
            if (p.pest !== this.lastPest) {
                this.lastPest = p.pest;
                if (p.pest && GameData.PEST_DEFS[p.pest]) {
                    this.pestBadge.active = true;
                    this.pestLbl.string = GameData.PEST_DEFS[p.pest].n;
                } else {
                    this.pestBadge.active = false;
                }
            }
        } else if (!p.unlocked) {
            this.fertBadge.active = false;
            this.pestBadge.active = false;
            const cost = this.mode === 'chengnan'
                ? GameData.paddyPlotCost(GameState.paddyPlotsOwned())
                : GameData.LAND_COSTS[Math.max(0, Math.min(GameData.LAND_COSTS.length - 1, this.index - 4))];
            const can = GameState.S.gold >= cost ? 1 : 0;
            if (can !== this.lastAfford || cost !== this.lastCost) {
                this.lastAfford = can;
                this.lastCost = cost;
                this.lockCostLbl.string = this.mode === 'chengnan' ? GameData.fmtNum(cost) : `${GameData.fmtNum(cost)}金`;
                if (this.mode === 'chengnan') {
                    this.lockCostLbl.color = hexColor(can ? UITheme.COL_WOOD_DARK : UITheme.COL_BAD);
                } else {
                    this.lockCostLbl.color = hexColor(can ? '#FFFDF7' : '#FFD4C2');
                }
            }
        } else {
            this.fertBadge.active = false;
            this.pestBadge.active = false;
        }
    }

    tickAnim(dt: number): void {
        if (this.readyBadge.active) {
            this.pulsePhase += dt * 4.2;
            this.cropSprite.node.setPosition(0, this.cropBaseY + Math.sin(this.pulsePhase) * 2.5, 0);
        }
    }

    private applyStyle(p: PlotState, tier: number): void {
        this.lockNode.active = !p.unlocked;
        this.emptyLbl.node.active = p.unlocked && p.crop === '';
        this.cropSprite.node.active = p.unlocked && p.crop !== '';
        this.progBar.root.active = p.unlocked && p.crop !== '' && !p.ready;
        this.timePill.active = p.unlocked && p.crop !== '' && !p.ready;
        this.waterIcon.active = p.unlocked && p.crop !== '' && !p.ready && p.watered && this.mode !== 'chengnan';
        this.readyBadge.active = p.unlocked && p.crop !== '' && p.ready;

        const col = this.index % 3;
        const lockedArt = col === 0 ? UIArt.PLOT_BED_LOCKED_L : (col === 2 ? UIArt.PLOT_BED_LOCKED_R : UIArt.PLOT_BED_LOCKED_C);
        const wetArt = col === 0 ? UIArt.PLOT_BED_WET_L : (col === 2 ? UIArt.PLOT_BED_WET_R : UIArt.PLOT_BED_WET_C);
        const dryArt = col === 0 ? UIArt.PLOT_BED_DRY_L : (col === 2 ? UIArt.PLOT_BED_DRY_R : UIArt.PLOT_BED_DRY_C);

        if (!p.unlocked) {
            loadSprite(this.bgSprite, this.mode === 'chengnan' ? 'textures/ghibli/plot_locked' : lockedArt, false);
            this.bgSprite.color = hexColor(this.mode === 'chengnan' ? '#D6F2F6' : '#FFFFFF');
            if (this.mode === 'chengnan') {
                drawBox(this.borderNode, this.root.getComponent(UITransform)!.width, this.root.getComponent(UITransform)!.height, '#00000000', '#7B6648A8', 10, 1.5);
            }
            return;
        }

        if (this.mode === 'chengnan') {
            loadSprite(this.bgSprite, 'textures/ghibli/plot_paddy', false);
            this.bgSprite.color = hexColor(p.ready ? '#FFFFF0' : '#FFFFFF');
            const uiT = this.root.getComponent(UITransform)!;
            drawBox(this.borderNode, uiT.width, uiT.height, '#00000000', p.ready ? '#F7D259' : '#6F5338C8', 10, p.ready ? 3 : 1.6);
        } else {
            loadSprite(this.bgSprite, p.watered ? wetArt : dryArt, false);
            if (tier === 1) this.bgSprite.color = hexColor('#B8ACA2');
            else if (tier === 2) this.bgSprite.color = hexColor('#FFD2C2');
            else this.bgSprite.color = hexColor(p.ready ? '#FFFDF2' : '#FFFFFF');
        }

        if (p.crop !== '') {
            this.cropSprite.node.setPosition(0, this.cropBaseY, 0);
            const cdef = GameData.getCrop(p.crop);
            if (this.mode === 'chengnan' && cdef) {
                this.cropSprite.color = hexColor(cdef.col);
            } else {
                this.cropSprite.color = hexColor('#FFFFFF');
            }
            if (p.ready) {
                this.cropSprite.node.setScale(new Vec3(1.04, 1.04, 1));
                loadSprite(this.cropSprite, GameData.cropIconRes(p.crop, 2));
            } else {
                const ratio = p.t / Math.max(0.1, p.need);
                const st: 0 | 1 = ratio < 0.45 ? 0 : 1;
                const sc = st === 0 ? 0.72 : 0.88;
                this.cropSprite.node.setScale(new Vec3(sc, sc, 1));
                loadSprite(this.cropSprite, GameData.cropIconRes(p.crop, st));
            }
        }
    }
}
