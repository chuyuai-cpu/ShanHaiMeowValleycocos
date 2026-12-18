import { Button, HorizontalTextAlignment, Label, Node, Sprite, tween, UITransform, Vec3 } from 'cc';
import { AdaptManager } from '../core/AdaptManager';
import { AudioManager } from '../core/AudioManager';
import { GameState, PlotState } from '../core/GameState';
import { GameData } from '../data/GameData';
import { drawBox, hexColor, loadSprite, makeLabel, makeNode, makeProgressBar, UITheme } from './UIHelper';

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

    constructor(parent: Node, index: number, mode: 'dryland' | 'chengnan', w: number, h: number) {
        this.index = index;
        this.mode = mode;
        const compact = mode === 'chengnan';

        this.root = makeNode(`Plot_${mode}_${index}`, w, h, parent);
        this.bgSprite = this.root.addComponent(Sprite);
        this.bgSprite.sizeMode = Sprite.SizeMode.CUSTOM;

        this.borderNode = makeNode('Border', w, h, this.root);

        const btn = this.root.addComponent(Button);
        btn.transition = Button.Transition.SCALE;
        btn.zoomScale = 0.94;
        this.root.on(Button.EventType.CLICK, () => this.onPressed());

        const cropSize = compact ? 44 : 68;
        const cropNode = makeNode('Crop', cropSize, cropSize, this.root);
        cropNode.setPosition(0, compact ? 4 : 4, 0);
        this.cropSprite = cropNode.addComponent(Sprite);
        this.cropSprite.sizeMode = Sprite.SizeMode.CUSTOM;

        this.lockNode = makeNode('LockPill', w - 12, compact ? 40 : 56, this.root);
        drawBox(this.lockNode, w - 12, compact ? 40 : 56, '#FFF9EDE6', '#B87938', 10, 2);
        const lockIcon = makeNode('LockIc', compact ? 15 : 20, compact ? 15 : 20, this.lockNode);
        lockIcon.setPosition(0, compact ? 9 : 12, 0);
        loadSprite(lockIcon.addComponent(Sprite), 'textures/svg/ui_lock');
        this.lockCostLbl = makeLabel(this.lockNode, '', compact ? 11 : 13, UITheme.COL_WOOD_DARK, w - 16, 18, HorizontalTextAlignment.CENTER);
        this.lockCostLbl.node.setPosition(0, compact ? -10 : -11, 0);

        this.emptyLbl = makeLabel(this.root, compact ? '+' : '+ 播种', compact ? 16 : 15, '#FFFDF6', w - 20, 26, HorizontalTextAlignment.CENTER);

        this.waterIcon = makeNode('WaterIc', compact ? 14 : 18, compact ? 14 : 18, this.root);
        this.waterIcon.setPosition(-w / 2 + 14, h / 2 - 14, 0);
        loadSprite(this.waterIcon.addComponent(Sprite), 'textures/svg/ui_drop');

        this.fertBadge = makeNode('Fert', 20, 18, this.root);
        this.fertBadge.setPosition(-w / 2 + 36, h / 2 - 14, 0);
        drawBox(this.fertBadge, 20, 18, '#4C9A52', '#E6F5C9', 5, 1);
        makeLabel(this.fertBadge, '肥', 10, '#FFFDF0', 18, 16, HorizontalTextAlignment.CENTER);

        this.pestBadge = makeNode('Pest', compact ? 42 : 58, 18, this.root);
        this.pestBadge.setPosition(0, 0, 0);
        drawBox(this.pestBadge, compact ? 42 : 58, 18, '#B84A39', '#FFE0B2', 6, 1);
        this.pestLbl = makeLabel(this.pestBadge, '虫', 10, '#FFFFFF', compact ? 40 : 54, 16, HorizontalTextAlignment.CENTER);
        this.pestBadge.active = false;

        this.timePill = makeNode('TimePill', compact ? 44 : 58, compact ? 16 : 20, this.root);
        this.timePill.setPosition(w / 2 - (compact ? 26 : 36), h / 2 - (compact ? 12 : 14), 0);
        drawBox(this.timePill, compact ? 44 : 58, compact ? 16 : 20, '#4A2C14D8', '#FFF4DC80', 8, 1);
        this.timeLbl = makeLabel(this.timePill, '', compact ? 10 : 11, '#FFFDF5', compact ? 40 : 54, 16, HorizontalTextAlignment.CENTER);

        this.progBar = makeProgressBar(this.root, w - (compact ? 14 : 24), compact ? 6 : 8, compact ? '#56E8DF' : '#8CD95B');
        this.progBar.root.setPosition(0, -h / 2 + (compact ? 8 : 10), 0);

        this.readyBadge = makeNode('Ready', compact ? 46 : 74, compact ? 18 : 22, this.root);
        this.readyBadge.setPosition(0, -h / 2 + (compact ? 12 : 16), 0);
        drawBox(this.readyBadge, compact ? 46 : 74, compact ? 18 : 22, UITheme.COL_PERSIM, UITheme.COL_PERSIM_DARK, 8, 2);
        makeLabel(this.readyBadge, compact ? '收!' : '★ 收获!', compact ? 10 : 12, '#FFFFFF', compact ? 42 : 70, 18, HorizontalTextAlignment.CENTER);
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
                this.lockCostLbl.color = hexColor(can ? UITheme.COL_WOOD_DARK : UITheme.COL_BAD);
            }
        } else {
            this.fertBadge.active = false;
            this.pestBadge.active = false;
        }
    }

    tickAnim(dt: number): void {
        if (this.readyBadge.active) {
            this.pulsePhase += dt * 4.2;
            this.cropSprite.node.setPosition(0, 6 + Math.sin(this.pulsePhase) * 2.8, 0);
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

        if (!p.unlocked) {
            loadSprite(this.bgSprite, 'textures/ui_v2/plot_locked_wild');
            this.bgSprite.color = hexColor(this.mode === 'chengnan' ? '#C2F0F5' : '#FFFDF5');
            drawBox(this.borderNode, this.root.getComponent(UITransform)!.width, this.root.getComponent(UITransform)!.height, '#00000000', '#A89070', 8, 1);
            return;
        }

        if (this.mode === 'chengnan') {
            loadSprite(this.bgSprite, 'textures/ui_v2/plot_paddy_water');
            this.bgSprite.color = hexColor(p.ready ? '#FFFFEE' : '#FFFFFF');
        } else {
            loadSprite(this.bgSprite, p.watered ? 'textures/ui_v2/plot_dryland_soil_wet' : 'textures/ui_v2/plot_dryland_soil');
            if (tier === 1) this.bgSprite.color = hexColor('#9E8E84');
            else if (tier === 2) this.bgSprite.color = hexColor('#FFAE94');
            else this.bgSprite.color = hexColor(p.ready ? '#FFF8E0' : '#FFFFFF');
        }

        const uiT = this.root.getComponent(UITransform)!;
        const borderCol = p.ready ? '#FFE05C' : (tier === 2 ? '#C94A38' : (tier === 1 ? '#2D241E' : '#8C5A2B'));
        drawBox(this.borderNode, uiT.width, uiT.height, '#00000000', borderCol, 8, p.ready ? 3 : 2);

        if (p.crop !== '') {
            this.cropSprite.node.setPosition(0, this.mode === 'chengnan' ? 4 : 6, 0);
            const cdef = GameData.getCrop(p.crop);
            if (this.mode === 'chengnan' && cdef) {
                this.cropSprite.color = hexColor(cdef.col);
            } else {
                this.cropSprite.color = hexColor('#FFFFFF');
            }
            if (p.ready) {
                loadSprite(this.cropSprite, GameData.cropIconRes(p.crop, 2));
            } else {
                const ratio = p.t / Math.max(0.1, p.need);
                loadSprite(this.cropSprite, GameData.cropIconRes(p.crop, ratio < 0.45 ? 0 : 1));
            }
        }
    }
}
