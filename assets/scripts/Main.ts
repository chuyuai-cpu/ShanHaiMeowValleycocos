import {
    _decorator,
    Component,
    EditBox,
    EventKeyboard,
    HorizontalTextAlignment,
    Input,
    input,
    KeyCode,
    Label,
    Layout,
    Node,
    Sprite,
    tween,
    UIOpacity,
    Vec3,
} from 'cc';
import { AudioManager } from './core/AudioManager';
import { GameState } from './core/GameState';
import { GameData } from './data/GameData';
import { StoryData, StoryScript } from './data/StoryData';
import { PanelController } from './ui/PanelController';
import { PlotCard } from './ui/PlotCard';
import { StoryDialogUI } from './ui/StoryDialogUI';
import { TownStageUI } from './ui/TownStageUI';
import {
    addBlocker,
    drawBox,
    loadSprite,
    makeButton,
    makeLabel,
    makeNode,
    makeProgressBar,
    makeScrollView,
    UITheme,
} from './ui/UIHelper';

const { ccclass } = _decorator;

@ccclass('Main')
export class Main extends Component {
    private goldLbl!: Label;
    private lvLbl!: Label;
    private xpBar!: { root: Node; setProgress: (r: number) => void };
    private dayWeatherLbl!: Label;
    private speedBtn!: { label: Label };
    private soundBtn!: { label: Label };
    private mapPrevBtn!: { node: Node };
    private mapNextBtn!: { node: Node };
    private mapBtns: Map<string, { setStyle: (s: 'prime' | 'leaf' | 'water' | 'ghost' | 'danger', disabled?: boolean) => void; label: Label }> = new Map();

    private drylandStage!: Node;
    private chengnanStage!: Node;
    private townStageUI!: TownStageUI;

    private blockTabs: Array<{ setStyle: (s: 'prime' | 'leaf' | 'water' | 'ghost' | 'danger', disabled?: boolean) => void; label: Label }> = [];
    private dryPlotCards: PlotCard[] = [];
    private paddyPlotCards: PlotCard[] = [];
    private strollerRow!: Node;
    private chengnanBeastRow!: Node;

    private hotbarRow!: Node;
    private hintLbl!: Label;
    private waterAllBtn!: { node: Node };
    private fertAllBtn!: { node: Node };
    private harvestAllBtn!: { node: Node };

    private panelCtrl!: PanelController;
    private storyDialog!: StoryDialogUI;
    private modalLayer!: Node;
    private modalCard!: Node;
    private modalDismissible = true;

    private toastLayer!: Node;
    private bannerNode!: Node;
    private bannerTitleLbl!: Label;
    private bannerSubLbl!: Label;
    private bannerTimer = 0;

    private liveTickAcc = 0;

    onLoad(): void {
        GameState.init();
        this.buildUI();
        this.connectSignals();
        input.on(Input.EventType.KEY_DOWN, this.onKeyDown, this);
        this.refreshAll();
        if (!GameState.S.seenWelcome) {
            this.showWelcomeModal();
        } else {
            GameState.triggerPrologueIfNeeded();
        }
    }

    onDestroy(): void {
        input.off(Input.EventType.KEY_DOWN, this.onKeyDown, this);
    }

    update(dt: number): void {
        GameState.tick(dt);
        for (const p of this.dryPlotCards) p.tickAnim(dt);
        for (const p of this.paddyPlotCards) p.tickAnim(dt);

        if (this.bannerTimer > 0) {
            this.bannerTimer -= dt;
            if (this.bannerTimer <= 0) this.bannerNode.active = false;
        }

        this.liveTickAcc += dt;
        if (this.liveTickAcc >= 0.25) {
            this.liveTickAcc = 0;
            this.refreshTopLive();
            const reg = GameState.S.active_region;
            if (reg === 'dryland') {
                for (const p of this.dryPlotCards) p.refresh();
            } else if (reg === 'chengnan') {
                for (const p of this.paddyPlotCards) p.refresh();
            }
            this.panelCtrl.updateLive();
            if (GameState.panelDirty) {
                this.panelCtrl.rebuild();
            }
            this.hintLbl.string = GameState.getHintText();
        }
    }

    private buildUI(): void {
        const root = this.node;
        // Background
        const bg = makeNode('BG', 1280, 720, root);
        drawBox(bg, 1280, 720, UITheme.COL_BG, '#00000000', 0, 0);

        // Top Bar (y = 328, h = 52)
        const topBar = makeNode('TopBar', 1256, 52, root);
        topBar.setPosition(0, 328, 0);
        drawBox(topBar, 1256, 52, UITheme.COL_PANEL, UITheme.COL_WOOD, 12, 2, 2);

        const titleLbl = makeLabel(topBar, '山海喵谷', 18, UITheme.COL_WOOD_DARK, 90, 32, HorizontalTextAlignment.LEFT);
        titleLbl.node.setPosition(-570, 0, 0);

        this.mapPrevBtn = makeButton(topBar, 28, 28, '◀', 'ghost', 12, () => {
            AudioManager.playClick();
            GameState.switchRegionStep(-1);
        });
        this.mapPrevBtn.node.setPosition(-498, 0, 0);

        GameData.MAPS.forEach((m, idx) => {
            const b = makeButton(topBar, 88, 30, m.n, 'ghost', 12, () => {
                AudioManager.playClick();
                GameState.setActiveRegion(m.id as 'dryland' | 'town' | 'chengnan');
            });
            b.node.setPosition(-434 + idx * 92, 0, 0);
            this.mapBtns.set(m.id, b);
        });

        this.mapNextBtn = makeButton(topBar, 28, 28, '▶', 'ghost', 12, () => {
            AudioManager.playClick();
            GameState.switchRegionStep(1);
        });
        this.mapNextBtn.node.setPosition(-186, 0, 0);

        // Gold pill
        const goldPill = makeNode('GoldPill', 132, 32, topBar);
        goldPill.setPosition(-88, 0, 0);
        drawBox(goldPill, 132, 32, '#FFF1CC', UITheme.COL_GOLD, 10, 2);
        const coinIc = makeNode('Coin', 20, 20, goldPill);
        coinIc.setPosition(-48, 0, 0);
        loadSprite(coinIc.addComponent(Sprite), 'textures/svg/ui_coin');
        this.goldLbl = makeLabel(goldPill, '120', 14, UITheme.COL_WOOD_DARK, 86, 26, HorizontalTextAlignment.RIGHT);
        this.goldLbl.node.setPosition(14, 0, 0);

        // Level & XP
        const lvPill = makeNode('LvPill', 146, 32, topBar);
        lvPill.setPosition(62, 0, 0);
        drawBox(lvPill, 146, 32, UITheme.COL_CREAM, UITheme.COL_WOOD, 10, 1);
        this.lvLbl = makeLabel(lvPill, 'Lv.1', 13, UITheme.COL_WOOD_DARK, 54, 24, HorizontalTextAlignment.LEFT);
        this.lvLbl.node.setPosition(-40, 2, 0);
        this.xpBar = makeProgressBar(lvPill, 72, 10, UITheme.COL_LEAF);
        this.xpBar.root.setPosition(26, 0, 0);

        // Day & Weather
        const dwNode = makeNode('DayWeather', 146, 32, topBar);
        dwNode.setPosition(218, 0, 0);
        drawBox(dwNode, 146, 32, UITheme.COL_CREAM, UITheme.COL_WOOD, 10, 1);
        this.dayWeatherLbl = makeLabel(dwNode, '第1天 · 晴', 12, UITheme.COL_INK, 136, 24, HorizontalTextAlignment.CENTER);

        // Speed / Sound / Menu
        this.speedBtn = makeButton(topBar, 52, 30, '1×', 'ghost', 12, () => {
            AudioManager.playClick();
            const cur = GameState.S.settings.speed;
            GameState.S.settings.speed = cur === 1 ? 2 : (cur === 2 ? 3 : 1);
            GameState.saveSoon();
            this.refreshTopLive();
        });
        this.speedBtn.node.setPosition(332, 0, 0);

        this.soundBtn = makeButton(topBar, 58, 30, '🔊开', 'ghost', 12, () => this.toggleSound());
        this.soundBtn.node.setPosition(392, 0, 0);

        const helpBtn = makeButton(topBar, 58, 30, '指南', 'ghost', 12, () => {
            AudioManager.playClick();
            this.showGuideModal();
        });
        helpBtn.node.setPosition(456, 0, 0);

        const menuBtn = makeButton(topBar, 72, 30, '菜单', 'prime', 12, () => {
            AudioManager.playClick();
            this.showMenuModal();
        });
        menuBtn.node.setPosition(528, 0, 0);

        // Left Stage Area (x = -196, y = -2, w = 860, h = 582)
        const stageW = 860;
        const stageH = 582;
        const stageRoot = makeNode('StageRoot', stageW, stageH, root);
        stageRoot.setPosition(-198, -2, 0);
        drawBox(stageRoot, stageW, stageH, '#F9EEDB', UITheme.COL_WOOD, 14, 2, 3);

        this.buildDrylandStage(stageRoot, stageW, stageH);
        this.townStageUI = new TownStageUI(stageRoot, stageW - 12, stageH - 12);
        this.buildChengnanStage(stageRoot, stageW, stageH);

        // Bottom Bar (x = -198, y = -324, w = 860, h = 56)
        const botBar = makeNode('BottomBar', stageW, 54, root);
        botBar.setPosition(-198, -324, 0);
        drawBox(botBar, stageW, 54, UITheme.COL_PANEL, UITheme.COL_WOOD, 12, 2, 2);

        this.hotbarRow = makeNode('Hotbar', 510, 40, botBar);
        this.hotbarRow.setPosition(-160, 0, 0);
        const hl = this.hotbarRow.addComponent(Layout);
        hl.type = Layout.Type.HORIZONTAL;
        hl.spacingX = 6;

        this.waterAllBtn = makeButton(botBar, 88, 34, '浇水(W)', 'water', 11, () => this.onWaterAllPressed());
        this.waterAllBtn.node.setPosition(148, 0, 0);

        this.fertAllBtn = makeButton(botBar, 88, 34, '施肥(F)', 'leaf', 11, () => GameState.fertilizeAll());
        this.fertAllBtn.node.setPosition(242, 0, 0);

        this.harvestAllBtn = makeButton(botBar, 88, 34, '收获(H)', 'prime', 11, () => this.onHarvestAllPressed());
        this.harvestAllBtn.node.setPosition(336, 0, 0);

        this.hintLbl = makeLabel(stageRoot, '', 12, UITheme.COL_INKS, stageW - 24, 20, HorizontalTextAlignment.CENTER);
        this.hintLbl.node.setPosition(0, -stageH / 2 + 16, 0);

        // Right Panel (x = 434, y = -28, w = 382, h = 640)
        this.panelCtrl = new PanelController(root, 382, 646);
        this.panelCtrl.root.setPosition(436, -29, 0);

        // Banner
        this.bannerNode = makeNode('Banner', 540, 68, root);
        this.bannerNode.setPosition(0, 240, 0);
        drawBox(this.bannerNode, 540, 68, '#FFF7E0', UITheme.COL_GOLD, 12, 3, 3);
        this.bannerTitleLbl = makeLabel(this.bannerNode, '', 16, UITheme.COL_WOOD_DARK, 510, 24, HorizontalTextAlignment.CENTER);
        this.bannerTitleLbl.node.setPosition(0, 14, 0);
        this.bannerSubLbl = makeLabel(this.bannerNode, '', 12, UITheme.COL_INKS, 510, 22, HorizontalTextAlignment.CENTER);
        this.bannerSubLbl.node.setPosition(0, -14, 0);
        this.bannerNode.active = false;

        // Toast Layer
        this.toastLayer = makeNode('ToastLayer', 520, 260, root);
        this.toastLayer.setPosition(-198, 220, 0);

        // Modal Layer
        this.modalLayer = makeNode('ModalLayer', 1280, 720, root);
        addBlocker(this.modalLayer);
        drawBox(this.modalLayer, 1280, 720, '#1A0F06B8', '#00000000', 0, 0);
        this.modalCard = makeNode('ModalCard', 520, 400, this.modalLayer);
        this.modalLayer.active = false;

        // Story Dialog
        this.storyDialog = new StoryDialogUI(root, (tag) => {
            GameState.completeStoryTag(tag);
            this.refreshAll();
        });
    }

    private buildDrylandStage(parent: Node, w: number, h: number): void {
        this.drylandStage = makeNode('DrylandStage', w, h, parent);

        // 6-Block Selector Bar at top of stage
        const blockBar = makeNode('BlockBar', w - 24, 40, this.drylandStage);
        blockBar.setPosition(0, h / 2 - 28, 0);
        const bl = blockBar.addComponent(Layout);
        bl.type = Layout.Type.HORIZONTAL;
        bl.spacingX = 8;

        for (let bi = 0; bi < GameData.BLOCK_COUNT; bi++) {
            const btn = makeButton(blockBar, 130, 32, `第${bi + 1}大格`, 'ghost', 12, () => {
                AudioManager.playClick();
                if (!GameState.S.blocks[bi].unlocked) {
                    GameState.unlockBlock(bi);
                } else {
                    GameState.setActiveBlock(bi);
                }
            });
            this.blockTabs.push(btn);
        }

        // 3 rows x 4 cols plot grid
        const plotW = 186;
        const plotH = 124;
        const gapX = 14;
        const gapY = 12;
        for (let i = 0; i < GameData.PLOTS_PER_BLOCK; i++) {
            const col = i % 4;
            const row = Math.floor(i / 4);
            const x = -(1.5 * (plotW + gapX)) + col * (plotW + gapX);
            const y = 114 - row * (plotH + gapY);
            const card = new PlotCard(this.drylandStage, i, 'dryland', plotW, plotH);
            card.root.setPosition(x, y, 0);
            this.dryPlotCards.push(card);
        }

        // Strolling Beasts & Home Visitors Bar
        this.strollerRow = makeNode('StrollerRow', w - 24, 72, this.drylandStage);
        this.strollerRow.setPosition(0, -h / 2 + 64, 0);
        const sl = this.strollerRow.addComponent(Layout);
        sl.type = Layout.Type.HORIZONTAL;
        sl.spacingX = 10;
    }

    private buildChengnanStage(parent: Node, w: number, h: number): void {
        this.chengnanStage = makeNode('ChengnanStage', w, h, parent);

        const hdr = makeLabel(this.chengnanStage, '城南荒田 · 36 块水田生态（天然润泽免浇水）', 14, UITheme.COL_WATER_DARK, 540, 26, HorizontalTextAlignment.LEFT);
        hdr.node.setPosition(-140, h / 2 - 26, 0);

        const plotW = 124;
        const plotH = 70;
        const gapX = 10;
        const gapY = 8;
        for (let i = 0; i < GameData.PADDY_PLOT_COUNT; i++) {
            const col = i % 6;
            const row = Math.floor(i / 6);
            const x = -(2.5 * (plotW + gapX)) + col * (plotW + gapX);
            const y = 200 - row * (plotH + gapY);
            const card = new PlotCard(this.chengnanStage, i, 'chengnan', plotW, plotH);
            card.root.setPosition(x, y, 0);
            this.paddyPlotCards.push(card);
        }

        this.chengnanBeastRow = makeNode('ChengnanBeasts', w - 24, 52, this.chengnanStage);
        this.chengnanBeastRow.setPosition(0, -h / 2 + 52, 0);
        const cl = this.chengnanBeastRow.addComponent(Layout);
        cl.type = Layout.Type.HORIZONTAL;
        cl.spacingX = 10;
    }

    private connectSignals(): void {
        GameState.on('state_changed', () => this.refreshAll());
        GameState.on('region_changed', () => this.refreshAll());
        GameState.on('block_changed', () => this.refreshAll());
        GameState.on('weather_changed', () => this.refreshTopLive());
        GameState.on('plot_updated', (idx: number) => this.dryPlotCards[idx]?.refresh());
        GameState.on('paddy_plot_updated', (idx: number) => this.paddyPlotCards[idx]?.refresh());
        GameState.on('toast_requested', (msg: string, kind: string) => this.showToast(msg, kind));
        GameState.on('banner_requested', (title: string, sub: string) => this.showBanner(title, sub));
        GameState.on('floater_requested', (hint: string, text: string, kind: string) => this.showFloater(hint, text, kind));
        GameState.on('story_dialog_requested', (script: StoryScript, tag: string) => this.storyDialog.startScript(script, tag));
        GameState.on('gift_picker_requested', (hid: string) => this.showGiftPickerModal(hid));
        GameState.on('game_won', () => this.showWinModal());
        GameState.on('beast_bubble_requested', (bid: string, text: string) => {
            const b = GameData.getBeast(bid);
            this.showToast(`${b ? b.n : bid}：「${text}」`, 'info');
        });
        GameState.on('partner_bubble_requested', (hid: string, text: string) => {
            const name = hid === 'chen_qianqian' ? '陈芊芊' : '青禾';
            this.showToast(`${name}：「${text}」`, 'info');
        });
    }

    private refreshTopLive(): void {
        if (!GameState.S) return;
        this.goldLbl.string = GameData.fmtNum(GameState.S.gold);
        const lv = GameState.S.level;
        this.lvLbl.string = `Lv.${lv}`;
        const need = GameData.xpNeed(lv);
        this.xpBar.setProgress(lv >= GameData.MAX_LEVEL ? 1 : GameState.S.xp / Math.max(1, need));
        const wdef = GameData.WEATHER_DEFS[GameState.S.weather] || GameData.WEATHER_DEFS.sunny;
        this.dayWeatherLbl.string = `第${GameState.S.day}天 · ${wdef.icon} (${wdef.short})`;
        this.speedBtn.label.string = `${GameState.S.settings.speed}×`;
        this.soundBtn.label.string = GameState.S.settings.sound ? '🔊开' : '🔇关';
    }

    private refreshAll(): void {
        if (!GameState.S) return;
        this.refreshTopLive();

        const reg = GameState.S.active_region;
        for (const m of GameData.MAPS) {
            const btn = this.mapBtns.get(m.id);
            if (!btn) continue;
            const unlk = GameState.isRegionUnlocked(m.id);
            btn.label.string = unlk ? m.n : `${m.n}(${m.unlock})`;
            btn.setStyle(m.id === reg ? 'prime' : 'ghost', !unlk);
        }

        this.drylandStage.active = reg === 'dryland';
        this.townStageUI.root.active = reg === 'town';
        this.chengnanStage.active = reg === 'chengnan';

        if (reg === 'dryland') {
            this.refreshBlockBar();
            for (const p of this.dryPlotCards) p.refresh();
            this.refreshStrollers();
        } else if (reg === 'town') {
            this.townStageUI.rebuild();
        } else if (reg === 'chengnan') {
            for (const p of this.paddyPlotCards) p.refresh();
            this.refreshChengnanBeasts();
        }

        this.refreshHotbar();
        this.panelCtrl.rebuild();
        this.hintLbl.string = GameState.getHintText();
    }

    private refreshBlockBar(): void {
        const activeBi = GameState.S.active_block;
        for (let bi = 0; bi < GameData.BLOCK_COUNT; bi++) {
            const info = GameState.getBlockInfo(bi);
            const btn = this.blockTabs[bi];
            if (!info.unlocked) {
                btn.label.string = `锁·${GameData.fmtNum(GameData.BLOCK_COSTS[bi])}`;
                btn.setStyle('ghost', false);
            } else {
                const tShort = GameData.SOIL_TIERS[info.soil_tier].short;
                const readyMark = info.ready > 0 ? ` ★${info.ready}` : '';
                btn.label.string = `${bi + 1}区·${tShort}${readyMark}`;
                btn.setStyle(bi === activeBi ? 'prime' : 'ghost', false);
            }
        }
    }

    private refreshStrollers(): void {
        this.strollerRow.removeAllChildren();
        const beasts = GameState.getOwnedBeasts().filter((b) => b.habitat === 'dryland');
        for (const b of beasts) {
            const card = makeButton(this.strollerRow, 118, 56, `${b.n}\n轻戳互动`, 'ghost', 11, () => GameState.petBeast(b.id));
            const ic = makeNode('Ic', 28, 28, card.node);
            ic.setPosition(-38, 0, 0);
            loadSprite(ic.addComponent(Sprite), GameData.beastIconRes(b.id));
            card.label.node.setPosition(16, 0, 0);
        }

        const visitors = GameState.getActiveHomeVisitors();
        for (const hid of visitors) {
            const name = hid === 'chen_qianqian' ? '陈芊芊' : '青禾';
            makeButton(this.strollerRow, 118, 56, `${name}\n院中叙话`, 'leaf', 11, () => {
                AudioManager.playClick();
                GameState.interactHeroineAtHome(hid);
            });
        }
    }

    private refreshChengnanBeasts(): void {
        this.chengnanBeastRow.removeAllChildren();
        const beasts = GameState.getOwnedBeasts().filter((b) => b.habitat === 'paddy');
        for (const b of beasts) {
            makeButton(this.chengnanBeastRow, 120, 38, `${b.n} · 轻戳`, 'water', 11, () => GameState.petBeast(b.id));
        }
    }

    private refreshHotbar(): void {
        this.hotbarRow.removeAllChildren();
        const reg = GameState.S.active_region;
        this.waterAllBtn.node.active = reg === 'dryland';
        this.fertAllBtn.node.active = reg === 'dryland' && GameState.S.level >= GameData.FERTILIZER_UNLOCK_LEVEL;
        this.harvestAllBtn.node.active = reg !== 'town';
        if (reg === 'town') return;

        const crops = GameData.getCropsByTerrain(reg === 'chengnan' ? 'water' : 'dryland');
        const selKey = reg === 'chengnan' ? 'sel_water' : 'sel';
        const curSel = GameState.S[selKey];

        crops.forEach((c, idx) => {
            const unlk = GameState.S.level >= c.unlock;
            const cnt = GameState.S.seeds[c.id] || 0;
            const txt = unlk ? `${idx + 1}.${c.n}(${cnt})` : `Lv.${c.unlock}`;
            const b = makeButton(this.hotbarRow, 80, 34, txt, c.id === curSel ? 'prime' : 'ghost', 10, () => {
                if (!unlk) {
                    GameState.emit('toast_requested', `Lv.${c.unlock} 解锁「${c.n}」`, 'warn');
                    return;
                }
                GameState.S[selKey] = c.id;
                AudioManager.playClick();
                this.refreshHotbar();
            });
            if (!unlk) b.setStyle('ghost', true);
        });
    }

    private onWaterAllPressed(): void {
        if (GameState.S.active_region === 'dryland') GameState.waterAll();
    }

    private onHarvestAllPressed(): void {
        if (GameState.S.active_region === 'chengnan') GameState.harvestAllPaddy();
        else if (GameState.S.active_region === 'dryland') GameState.harvestAll();
    }

    private toggleSound(): void {
        GameState.S.settings.sound = !GameState.S.settings.sound;
        AudioManager.setEnabled(GameState.S.settings.sound);
        GameState.saveSoon();
        this.refreshTopLive();
    }

    private onKeyDown(ev: EventKeyboard): void {
        if (this.storyDialog.visible) return;
        if (ev.keyCode === KeyCode.ESCAPE && this.modalLayer.active && this.modalDismissible) {
            this.closeModal();
            return;
        }
        if (this.modalLayer.active) return;

        if (ev.keyCode === KeyCode.ARROW_LEFT) {
            AudioManager.playClick();
            GameState.switchRegionStep(-1);
        } else if (ev.keyCode === KeyCode.ARROW_RIGHT) {
            AudioManager.playClick();
            GameState.switchRegionStep(1);
        } else if (ev.keyCode === KeyCode.KEY_W) {
            this.onWaterAllPressed();
        } else if (ev.keyCode === KeyCode.KEY_F && GameState.S.active_region === 'dryland') {
            GameState.fertilizeAll();
        } else if (ev.keyCode === KeyCode.KEY_H) {
            this.onHarvestAllPressed();
        } else if (ev.keyCode === KeyCode.KEY_M) {
            this.toggleSound();
        } else if (ev.keyCode >= KeyCode.DIGIT_1 && ev.keyCode <= KeyCode.DIGIT_6) {
            const reg = GameState.S.active_region;
            if (reg !== 'town') {
                const crops = GameData.getCropsByTerrain(reg === 'chengnan' ? 'water' : 'dryland');
                const idx = ev.keyCode - KeyCode.DIGIT_1;
                if (idx < crops.length && GameState.S.level >= crops[idx].unlock) {
                    const selKey = reg === 'chengnan' ? 'sel_water' : 'sel';
                    GameState.S[selKey] = crops[idx].id;
                    AudioManager.playClick();
                    this.refreshHotbar();
                }
            }
        }
    }

    private showToast(msg: string, kind = 'info'): void {
        if (this.toastLayer.children.length >= 4) {
            this.toastLayer.children[0].destroy();
        }
        const bgHex = kind === 'ok' ? '#3B7A37' : (kind === 'warn' ? '#B86A22' : (kind === 'bad' ? '#A83226' : '#5A3412'));
        const tNode = makeNode('Toast', 480, 34, this.toastLayer);
        const idx = this.toastLayer.children.length - 1;
        tNode.setPosition(0, -idx * 40, 0);
        drawBox(tNode, 480, 34, bgHex, '#FFF0D0', 10, 1);
        makeLabel(tNode, msg, 12, '#FFFFFF', 460, 28, HorizontalTextAlignment.CENTER);
        const op = tNode.addComponent(UIOpacity);
        op.opacity = 255;
        tween(op).delay(2.0).to(0.45, { opacity: 0 }).call(() => tNode.destroy()).start();
    }

    private showBanner(title: string, sub: string): void {
        this.bannerTitleLbl.string = title;
        this.bannerSubLbl.string = sub;
        this.bannerNode.active = true;
        this.bannerTimer = 4.2;
    }

    private showFloater(hint: string, text: string, kind: string): void {
        let pos = new Vec3(-198, 20, 0);
        if (hint.startsWith('plot:')) {
            const idx = parseInt(hint.slice(5), 10);
            const card = this.dryPlotCards[idx];
            if (card) pos = card.root.worldPosition.clone();
        } else if (hint.startsWith('paddy:')) {
            const idx = parseInt(hint.slice(6), 10);
            const card = this.paddyPlotCards[idx];
            if (card) pos = card.root.worldPosition.clone();
        }
        const fn = makeNode('Floater', 180, 28, this.node);
        if (hint.startsWith('plot:') || hint.startsWith('paddy:')) fn.setWorldPosition(pos);
        else fn.setPosition(pos);
        const col = kind === 'crit' ? '#D97706' : (kind === 'water' ? '#0284C7' : '#2E7D32');
        makeLabel(fn, text, 14, col, 180, 26, HorizontalTextAlignment.CENTER);
        const op = fn.addComponent(UIOpacity);
        tween(fn).by(0.85, { position: new Vec3(0, 42, 0) }).start();
        tween(op).delay(0.35).to(0.5, { opacity: 0 }).call(() => fn.destroy()).start();
    }

    private openModal(w: number, h: number, dismissible = true): Node {
        this.modalDismissible = dismissible;
        this.modalCard.removeAllChildren();
        this.modalCard.getComponent('cc.UITransform')!.setContentSize(w, h);
        drawBox(this.modalCard, w, h, UITheme.COL_PANEL, UITheme.COL_WOOD, 16, 3, 4);
        this.modalLayer.active = true;
        return this.modalCard;
    }

    private closeModal(): void {
        this.modalLayer.active = false;
        this.modalCard.removeAllChildren();
    }

    private showWelcomeModal(): void {
        const card = this.openModal(520, 340, false);
        makeLabel(card, '欢迎来到 · 山海喵谷', 20, UITheme.COL_WOOD_DARK, 460, 32, HorizontalTextAlignment.CENTER).node.setPosition(0, 124, 0);
        const body = '在这座温暖治愈的山海小谷里：\n• 开垦灵田、种植山海灵草，随晴阴雨天照料田地\n• 建造工坊炼丹酿造，收益翻倍\n• 领养腓腓、当康、耳鼠、毕方、九尾狐等山海异兽\n• Lv.6 解锁灵谷镇，结识陈芊芊与青禾，Lv.7 解锁城南 36 块水田！';
        makeLabel(card, body, 13, UITheme.COL_INK, 460, 160, HorizontalTextAlignment.LEFT, true).node.setPosition(0, 18, 0);
        makeButton(card, 180, 42, '踏入山海喵谷', 'prime', 15, () => {
            AudioManager.playClick();
            GameState.S.seenWelcome = true;
            GameState.saveSoon();
            this.closeModal();
            GameState.triggerPrologueIfNeeded();
        }).node.setPosition(0, -118, 0);
    }

    private showMenuModal(): void {
        const card = this.openModal(400, 320, true);
        makeLabel(card, '山海菜单', 18, UITheme.COL_WOOD_DARK, 340, 28, HorizontalTextAlignment.CENTER).node.setPosition(0, 124, 0);
        makeButton(card, 260, 38, '🎁 兑换码（测试补币）', 'prime', 13, () => this.showRedeemModal()).node.setPosition(0, 62, 0);
        makeButton(card, 260, 38, '📖 玩法指南与快捷键', 'ghost', 13, () => this.showGuideModal()).node.setPosition(0, 12, 0);
        makeButton(card, 260, 38, '💾 立即保存进度', 'leaf', 13, () => {
            GameState.saveGame();
            GameState.emit('toast_requested', '进度已保存', 'ok');
            this.closeModal();
        }).node.setPosition(0, -38, 0);
        makeButton(card, 260, 38, '🔄 重置山谷存档', 'danger', 13, () => this.showConfirmRestartModal()).node.setPosition(0, -88, 0);
        makeButton(card, 140, 32, '关闭', 'ghost', 12, () => this.closeModal()).node.setPosition(0, -132, 0);
    }

    private showRedeemModal(): void {
        const card = this.openModal(440, 280, true);
        makeLabel(card, '输入兑换码', 18, UITheme.COL_WOOD_DARK, 380, 28, HorizontalTextAlignment.CENTER).node.setPosition(0, 102, 0);
        makeLabel(card, '可用测试码：TESTGOLD (+1万) / MIAO666 (+1千) / VIP2026 (+2万)', 11, UITheme.COL_INKS, 400, 24, HorizontalTextAlignment.CENTER).node.setPosition(0, 66, 0);

        const ebBg = makeNode('EditBg', 300, 38, card);
        ebBg.setPosition(0, 18, 0);
        drawBox(ebBg, 300, 38, '#FFFFFF', UITheme.COL_WOOD, 8, 2);
        const eb = ebBg.addComponent(EditBox);
        eb.placeholder = '请输入兑换码（如 TESTGOLD）';
        eb.maxLength = 24;

        const msgLbl = makeLabel(card, '', 12, UITheme.COL_PERSIM_DARK, 380, 24, HorizontalTextAlignment.CENTER);
        msgLbl.node.setPosition(0, -24, 0);

        makeButton(card, 130, 36, '兑换', 'prime', 13, () => {
            const res = GameState.redeemCode(eb.string);
            msgLbl.string = res.msg;
        }).node.setPosition(-74, -78, 0);
        makeButton(card, 110, 36, '返回', 'ghost', 13, () => this.closeModal()).node.setPosition(74, -78, 0);
    }

    private showConfirmRestartModal(): void {
        const card = this.openModal(400, 220, true);
        makeLabel(card, '确定要重置山谷吗？', 17, UITheme.COL_BAD, 360, 28, HorizontalTextAlignment.CENTER).node.setPosition(0, 64, 0);
        makeLabel(card, '所有灵田、金币、工坊与剧情进度将清空重新开始。', 12, UITheme.COL_INK, 340, 44, HorizontalTextAlignment.CENTER, true).node.setPosition(0, 14, 0);
        makeButton(card, 120, 36, '确认重置', 'danger', 13, () => {
            GameState.resetGame();
            this.closeModal();
            this.refreshAll();
        }).node.setPosition(-74, -56, 0);
        makeButton(card, 120, 36, '取消', 'ghost', 13, () => this.closeModal()).node.setPosition(74, -56, 0);
    }

    private showGuideModal(): void {
        const card = this.openModal(520, 360, true);
        makeLabel(card, '玩法指南 & 快捷键', 18, UITheme.COL_WOOD_DARK, 460, 28, HorizontalTextAlignment.CENTER).node.setPosition(0, 142, 0);
        const guide =
            '【快捷键】\n' +
            '◀ / ▶：切换地图（山海喵谷 / 灵谷镇 / 城南荒田）\n' +
            '1 ~ 6：快速选择当前区域作物种子\n' +
            'W：一键浇水   F：一键施肥   H：一键收获（玉镰Lv.2）\n' +
            'M：开关音效   Esc：关闭弹窗\n\n' +
            '【核心机制】\n' +
            '• 旱地点击顺序：开垦 → 驱虫 → 播种 → 收获 → 浇水 → 施肥\n' +
            '• Lv.6 解锁灵谷镇（G土匠升级黑/红土、阶梯店铺、陈芊芊与青禾剧情）\n' +
            '• Lv.7 解锁城南荒田（36块水田，水系灵草联动灵谷镇隐藏店铺）';
        makeLabel(card, guide, 12, UITheme.COL_INK, 460, 210, HorizontalTextAlignment.LEFT, true).node.setPosition(0, 8, 0);
        makeButton(card, 140, 36, '我知道了', 'prime', 13, () => this.closeModal()).node.setPosition(0, -134, 0);
    }

    private showGiftPickerModal(heroineId: string): void {
        const hdef = StoryData.getHeroine(heroineId);
        if (!hdef) return;
        const card = this.openModal(460, 380, true);
        makeLabel(card, `赠礼给 · ${hdef.name}`, 18, UITheme.COL_WOOD_DARK, 400, 28, HorizontalTextAlignment.CENTER).node.setPosition(0, 154, 0);

        const sv = makeScrollView(card, 420, 240, 6, 6);
        sv.root.setPosition(0, 6, 0);
        let any = false;
        for (const id of GameData.INV_ORDER) {
            const qty = GameState.S.inv[id] || 0;
            if (qty <= 0) continue;
            any = true;
            const row = makeNode('GiftRow', 396, 36, sv.content);
            drawBox(row, 396, 36, UITheme.COL_CARD, UITheme.COL_WOOD, 8, 1);
            makeLabel(row, `${GameState.ITEMS[id].n} ×${qty}`, 12, UITheme.COL_INK, 240, 24, HorizontalTextAlignment.LEFT).node.setPosition(-64, 0, 0);
            makeButton(row, 84, 26, '赠送', 'prime', 11, () => {
                this.closeModal();
                GameState.giftItemToHeroine(heroineId, id);
            }).node.setPosition(142, 0, 0);
        }
        if (!any) {
            makeLabel(sv.content, '仓库里还没有可赠送的灵草或丹炉成品哦～', 12, UITheme.COL_INKS, 380, 40, HorizontalTextAlignment.CENTER);
        }
        makeButton(card, 130, 34, '先不送了', 'ghost', 12, () => this.closeModal()).node.setPosition(0, -148, 0);
    }

    private showWinModal(): void {
        const card = this.openModal(480, 300, true);
        makeLabel(card, '🎉 恭喜达成「山海谷主」！', 20, UITheme.COL_WOOD_DARK, 420, 32, HorizontalTextAlignment.CENTER).node.setPosition(0, 102, 0);
        const msg = `累计经营收入：${GameData.fmtNum(GameState.S.stats.earned)} 金币\n灵谷镇 G土匠已为你解锁「灵蕴红土」最高阶地脉升级，继续经营山海喵谷吧！`;
        makeLabel(card, msg, 13, UITheme.COL_INK, 420, 100, HorizontalTextAlignment.CENTER, true).node.setPosition(0, 14, 0);
        makeButton(card, 160, 40, '继续经营山谷', 'prime', 14, () => this.closeModal()).node.setPosition(0, -96, 0);
    }
}
