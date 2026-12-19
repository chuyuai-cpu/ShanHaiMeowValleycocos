import {
    _decorator,
    Button,
    Color,
    Component,
    EditBox,
    EventKeyboard,
    HorizontalTextAlignment,
    ImageAsset,
    Input,
    input,
    KeyCode,
    Label,
    Layout,
    Layers,
    Node,
    ScrollView,
    Sprite,
    SpriteFrame,
    Texture2D,
    Tween,
    tween,
    UIOpacity,
    UITransform,
    Vec3,
    view,
} from 'cc';
import { AdaptManager } from './core/AdaptManager';
import { WeChatAdapter } from './core/WeChatAdapter';
import { AudioManager } from './core/AudioManager';
import { GameState } from './core/GameState';
import { GameData } from './data/GameData';
import { StoryData, StoryScript } from './data/StoryData';
import { FXLayer } from './ui/FXLayer';
import { PanelController } from './ui/PanelController';
import { PlotCard } from './ui/PlotCard';
import { StoryDialogUI } from './ui/StoryDialogUI';
import { TownStageUI } from './ui/TownStageUI';
import {
    addBlocker,
    applyPanelSprite,
    BtnStyle,
    destroyChildren,
    drawBox,
    hexColor,
    loadSprite,
    makeButton,
    makeHorizontalScrollView,
    makeLabel,
    makeNode,
    makeOrbButton,
    makeProgressBar,
    makeRadialProgressRing,
    makeRoundWoodButton,
    makeScrollView,
    preloadUIArt,
    UIArt,
    UITheme,
} from './ui/UIHelper';
import { ValleyBackground } from './ui/ValleyBackground';

const { ccclass } = _decorator;

@ccclass('Main')
export class Main extends Component {
    private valleyBg!: ValleyBackground;
    private fxLayer!: FXLayer;
    private goldPillNode!: Node;
    private goldLbl!: Label;
    private lvLbl!: Label;
    private xpBar!: { root: Node; setProgress: (r: number) => void };
    private dayWeatherLbl!: Label;
    private speedBtn!: { node: Node; label: Label; sprite: Sprite };
    private soundBtn!: { node: Node; label: Label; sprite: Sprite };
    private bgmBtn!: { node: Node; label: Label; sprite: Sprite };
    private hudY = 0;
    private mapSignRoot!: Node;
    private mapBtns: Map<string, { node: Node; sprite: Sprite; label: Label; setActiveState: (active: boolean, unlocked: boolean) => void }> = new Map();

    private drylandStage!: Node;
    private chengnanStage!: Node;
    private townStageUI!: TownStageUI;

    private blockTabs: Array<{ node: Node; sprite: Sprite; label: Label; setActiveState: (active: boolean, unlocked: boolean) => void }> = [];
    private dryPlotCards: PlotCard[] = [];
    private paddyPlotCards: PlotCard[] = [];
    private strollerRow!: Node;
    private chengnanBeastRow!: Node;
    private strollerNodes: Map<string, Node> = new Map();

    private bottomControlsRow!: Node;
    private hotbarPanel!: Node;
    private hotbarScroll!: { root: Node; scroll: ScrollView; content: Node };
    private hotbarRow!: Node;
    private hotbarHintL!: Node;
    private hotbarHintR!: Node;
    private orbCluster!: Node;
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
    private bannerQueue: Array<{ title: string; sub: string }> = [];
    private loadingOverlay: Node | null = null;
    private isLoadingOverlayActive = false;

    private liveTickAcc = 0;

    onLoad(): void {
        this.node.layer = Layers.Enum.UI_2D;
        AdaptManager.refresh();
        WeChatAdapter.init();
        this.buildUI();
        this.connectSignals();
        GameState.init();
        input.on(Input.EventType.KEY_DOWN, this.onKeyDown, this);
        view.setResizeCallback(() => {
            const m = AdaptManager.refresh();
            this.valleyBg.resize(m.visibleW, m.visibleH);
            this.fxLayer.resize(m.visibleW, m.visibleH);
            this.modalLayer.getComponent(UITransform)?.setContentSize(m.visibleW, m.visibleH);
            this.fxLayer.root.getComponent(UITransform)?.setContentSize(m.visibleW, m.visibleH);
            this.storyDialog.root.getComponent(UITransform)?.setContentSize(m.visibleW, m.visibleH);
        });
        this.showLoadingOverlay();
        this.refreshAll();
        this.valleyBg.setWeather(GameState.S.weather);
    }

    onDestroy(): void {
        input.off(Input.EventType.KEY_DOWN, this.onKeyDown, this);
        view.setResizeCallback(null);
        Tween.stopAllByTarget(this.modalCard);
        Tween.stopAllByTarget(this.bannerNode);
        AudioManager.destroy();
        GameState.clearAllListeners();
    }

    update(dt: number): void {
        GameState.tick(dt);
        this.valleyBg.tick(dt);
        for (const p of this.dryPlotCards) p.tickAnim(dt);
        for (const p of this.paddyPlotCards) p.tickAnim(dt);

        if (this.bannerTimer > 0) {
            this.bannerTimer -= dt;
            if (this.bannerTimer <= 0) {
                const next = this.bannerQueue.shift();
                if (next) {
                    this.bannerTitleLbl.string = next.title;
                    this.bannerSubLbl.string = next.sub;
                    this.bannerTimer = 3.6;
                } else {
                    this.bannerNode.active = false;
                }
            }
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
        }
    }

    private buildUI(): void {
        const root = this.node;
        const m = AdaptManager.metrics;
        const visW = m.visibleW;
        const visH = m.visibleH;
        // topInset already clears the WeChat capsule bottom + 8px, avoiding double offset on notched screens
        const topY = visH / 2 - m.topInset;
        const botY = -visH / 2 + m.bottomInset;

        // 1. Illustrated Weather-Reactive Ghibli Valley Background
        this.valleyBg = new ValleyBackground(root, visW, visH);

        // 2. Healing Wood-Frame Top HUD aligned to 03_linggu_town_layer_1.png (720×1280)
        const hudY = topY - 50;
        this.hudY = hudY;
        const topHud = makeNode('TopHUD', 720, 96, root);
        topHud.setPosition(0, hudY, 0);

        // Left cat-avatar wooden bar (450:92 exact aspect ratio matching repaired top_hud_left_v2.png)
        const leftBar = makeNode('GoldPill', 364, 74, topHud);
        leftBar.setPosition(-164, 0, 0);
        const lbSp = applyPanelSprite(leftBar, UIArt.TOP_HUD_LEFT_V2, false);
        lbSp.trim = false;
        this.goldPillNode = leftBar;

        this.lvLbl = makeLabel(leftBar, 'Lv.1', 16, '#FFFDF5', 66, 24, HorizontalTextAlignment.CENTER, false, '#4A2B12', 1.8);
        this.lvLbl.node.setPosition(-83, 11, 0);

        this.xpBar = makeProgressBar(leftBar, 56, 7, '#F0B64B', '#4A2B1200');
        this.xpBar.root.setPosition(-83, -8, 0);

        this.goldLbl = makeLabel(leftBar, '120', 19, '#FFFDF5', 148, 28, HorizontalTextAlignment.CENTER, false, '#4A2B12', 1.8);
        this.goldLbl.node.setPosition(78, 1, 0);

        // Right weather parchment plaque (114:54 aspect ratio)
        const weatherPlaque = makeNode('WeatherPlaque', 118, 56, topHud);
        weatherPlaque.setPosition(86, 0, 0);
        const wpSp = applyPanelSprite(weatherPlaque, UIArt.TOP_HUD_WEATHER_V2, false);
        wpSp.trim = false;
        this.dayWeatherLbl = makeLabel(weatherPlaque, '第1天 晴', 13, '#4A2B12', 68, 40, HorizontalTextAlignment.CENTER, true);
        this.dayWeatherLbl.node.setPosition(22, 0, 0);

        // 4 Compact Round Wooden Control Buttons (speed, sfx, bgm, menu)
        this.speedBtn = makeRoundWoodButton(topHud, 44, '1x', 15, () => {
            AudioManager.playClick();
            const cur = GameState.S.settings.speed;
            GameState.S.settings.speed = cur === 1 ? 2 : (cur === 2 ? 3 : 1);
            GameState.saveSoon();
            this.refreshTopLive();
        }, UIArt.BTN_ROUND_WOOD_V2);
        this.speedBtn.node.setPosition(176, 0, 0);

        this.soundBtn = makeRoundWoodButton(topHud, 44, '', 15, () => this.toggleSound(), UIArt.BTN_ROUND_SPEAKER);
        this.soundBtn.node.setPosition(224, 0, 0);

        this.bgmBtn = makeRoundWoodButton(topHud, 44, '', 15, () => this.toggleBgm(), UIArt.BTN_ROUND_MUSIC);
        this.bgmBtn.node.setPosition(272, 0, 0);

        const menuBtn = makeRoundWoodButton(topHud, 44, '', 16, () => {
            AudioManager.playClick();
            this.showMenuModal();
        }, UIArt.BTN_ROUND_MENU);
        menuBtn.node.setPosition(320, 0, 0);

        // 3. Full-Width Horizontal Braided Rope + Hanging Map Tabs (03_linggu_town_layer_1.png style)
        const mapSignRoot = makeNode('MapSignboards', 720, 96, root);
        // Unified rope position aligned to user red-box guide
        mapSignRoot.setPosition(0, hudY - 138, 0);
        this.mapSignRoot = mapSignRoot;

        const rope = makeNode('RopeStrip', 720, 19, mapSignRoot);
        rope.setPosition(0, 16, 0);
        const rpSp = applyPanelSprite(rope, UIArt.ROPE_STRIP_V2, false);
        rpSp.trim = false;

        const signXs = [-204, 0, 204];
        GameData.MAPS.forEach((mp, idx) => {
            const signNode = makeNode(`MapSign_${mp.id}`, 144, 76, mapSignRoot);
            signNode.setPosition(signXs[idx], -6, 0);
            const sp = signNode.addComponent(Sprite);
            sp.sizeMode = Sprite.SizeMode.CUSTOM;
            sp.type = Sprite.Type.SIMPLE;
            sp.trim = false;
            const lbl = makeLabel(signNode, mp.n, 16, '#FFFDF7', 126, 28, HorizontalTextAlignment.CENTER, false, '#4A2B12', 1.8);
            lbl.node.setPosition(0, -10, 0);

            const btn = signNode.addComponent(Button);
            btn.transition = Button.Transition.SCALE;
            btn.zoomScale = 0.94;
            signNode.on(Button.EventType.CLICK, () => {
                AudioManager.playClick();
                GameState.setActiveRegion(mp.id as 'dryland' | 'town' | 'chengnan');
            });

            const setActiveState = (active: boolean, unlocked: boolean) => {
                const uiT = signNode.getComponent(UITransform)!;
                if (active) {
                    uiT.setContentSize(166, 90);
                    signNode.setPosition(signXs[idx], -4, 0);
                    loadSprite(sp, UIArt.TAB_SIGN_ACTIVE_V2, false);
                    lbl.node.setPosition(0, -12, 0);
                } else {
                    uiT.setContentSize(144, 76);
                    signNode.setPosition(signXs[idx], -8, 0);
                    loadSprite(sp, UIArt.TAB_SIGN_IDLE_V2, false);
                    lbl.node.setPosition(0, -10, 0);
                }
                sp.color = unlocked ? new Color(255, 255, 255, 255) : hexColor('#C8BEB0', 235);
                lbl.color = hexColor(active ? '#FFFDF7' : (unlocked ? '#FFF6E2' : '#E0D5C2'));
            };
            this.mapBtns.set(mp.id, { node: signNode, sprite: sp, label: lbl, setActiveState });
        });

        // 4. Bottom Controls Layout — 1:1 aligned to 03_linggu_town_layer_1.png (720×1280)
        const navH = 117;
        const navY = botY + navH / 2;
        const controlsY = botY + 191;

        // Stage safe vertical bounds (guarantees zero overlap on 9:16, 9:19.5, and short 3:4 screens!)
        const stageTop = topY - 90;
        const stageBot = controlsY + 86;
        const stageW = 704;
        const stageH = Math.max(440, stageTop - stageBot);
        const stageCenterY = (stageTop + stageBot) / 2;

        const stageRoot = makeNode('StageRoot', stageW, stageH, root);
        stageRoot.setPosition(0, stageCenterY, 0);

        this.buildDrylandStage(stageRoot, stageW, stageH);
        this.townStageUI = new TownStageUI(stageRoot, stageW - 8, stageH - 8);
        this.buildChengnanStage(stageRoot, stageW, stageH);
        // Ensure hanging rope map tabs visually overlap the top rim of TownWoodBacking just like 03_linggu_town.jpg
        this.mapSignRoot.setSiblingIndex(stageRoot.getSiblingIndex() + 1);

        // Bottom Controls Row: Left Wooden Seed Tray (with clipped horizontal scroll) + Right Staggered Triangle Orbs
        this.bottomControlsRow = makeNode('BottomControlsRow', 720, 184, root);
        this.bottomControlsRow.setPosition(0, controlsY, 0);

        this.hotbarPanel = makeNode('SeedTray', 434, 164, this.bottomControlsRow);
        this.hotbarPanel.setPosition(-120, 0, 0);
        const traySp = applyPanelSprite(this.hotbarPanel, UIArt.SEED_TRAY_V2, false);
        traySp.trim = false;
        this.hotbarScroll = makeHorizontalScrollView(this.hotbarPanel, 376, 114, 4, 2);
        this.hotbarScroll.root.setPosition(0, -1, 0);
        this.hotbarRow = this.hotbarScroll.content;

        const hintL = makeLabel(this.hotbarPanel, '‹', 20, '#FFFDF5', 22, 34, HorizontalTextAlignment.CENTER, false, '#4A2B12', 1.8);
        hintL.node.setPosition(-198, -1, 0);
        this.hotbarHintL = hintL.node;
        this.hotbarHintL.active = false;
        const hintR = makeLabel(this.hotbarPanel, '›', 20, '#FFFDF5', 22, 34, HorizontalTextAlignment.CENTER, false, '#4A2B12', 1.8);
        hintR.node.setPosition(198, -1, 0);
        this.hotbarHintR = hintR.node;
        this.hotbarHintR.active = false;

        this.orbCluster = makeNode('OrbCluster', 240, 184, this.bottomControlsRow);
        this.orbCluster.setPosition(236, 0, 0);

        this.waterAllBtn = makeOrbButton(this.orbCluster, 92, UIArt.ORB_WATER, '', '#1B445E', () => this.onWaterAllPressed());
        this.waterAllBtn.node.setPosition(-10, 56, 0);

        this.fertAllBtn = makeOrbButton(this.orbCluster, 84, UIArt.ORB_FERT, '', '#244C1E', () => GameState.fertilizeAll());
        this.fertAllBtn.node.setPosition(-48, -32, 0);

        this.harvestAllBtn = makeOrbButton(this.orbCluster, 110, UIArt.ORB_HARVEST, '', '#6E3C0C', () => this.onHarvestAllPressed());
        this.harvestAllBtn.node.setPosition(55, -25, 0);

        // 5. Unified Carved Wood Bottom Dock + Slide-up Field-Journal Drawer
        const drawerH = Math.min(760, Math.round(visH * 0.62));
        this.panelCtrl = new PanelController(root, visW, visH, navY, drawerH);

        // 6. FX Layer (Particles, Flying Coins, Speech Bubbles)
        this.fxLayer = new FXLayer(root, visW, visH);

        // 7. Banner & Toast Layer (unified v2 hand-drawn wood/parchment art with high-legibility font sizes)
        this.bannerNode = makeNode('Banner', 660, 104, root);
        this.bannerNode.setPosition(0, topY - 134, 0);
        const bannerSp = applyPanelSprite(this.bannerNode, UIArt.DRAWER_CARD_SLOT_V2, true);
        bannerSp.trim = false;
        this.bannerTitleLbl = makeLabel(this.bannerNode, '', 28, UITheme.COL_WOOD_DARK, 600, 36, HorizontalTextAlignment.CENTER, false, '#FFF9EB', 1.4);
        this.bannerTitleLbl.node.setPosition(0, 20, 0);
        this.bannerSubLbl = makeLabel(this.bannerNode, '', 21, '#6E4C2D', 600, 30, HorizontalTextAlignment.CENTER);
        this.bannerSubLbl.node.setPosition(0, -18, 0);
        this.bannerNode.active = false;

        this.toastLayer = makeNode('ToastLayer', 640, 260, root);
        this.toastLayer.setPosition(0, topY - 246, 0);

        // 8. Modal Layer
        this.modalLayer = makeNode('ModalLayer', visW, visH, root);
        addBlocker(this.modalLayer);
        drawBox(this.modalLayer, visW, visH, '#26170AB0', '#00000000', 0, 0);
        this.modalCard = makeNode('ModalCard', 600, 420, this.modalLayer);
        this.modalLayer.active = false;

        // 9. Picture-Book Story Dialog
        this.storyDialog = new StoryDialogUI(root, visW, visH, (tag) => {
            GameState.completeStoryTag(tag);
            this.refreshAll();
        });
    }

    private buildDrylandStage(parent: Node, w: number, h: number): void {
        this.drylandStage = makeNode('DrylandStage', w, h, parent);

        // Generous Ghibli sky, clouds, terraced hills & pavilion breathing room (~40.5% of stage height)
        const skyBreathing = Math.min(368, Math.max(96, Math.floor(h * 0.405)));
        const blockRowH = 44;
        const strollerH = 48;

        // Carved Wooden 1区~6区 Tabs with Golden Paw (active) & Corner Padlock (locked) matching 01_main_farm.jpg
        const pegW = 70;
        const pegGap = 5;
        const totalPegW = GameData.BLOCK_COUNT * pegW + (GameData.BLOCK_COUNT - 1) * pegGap;
        const pegStartX = -totalPegW / 2 + pegW / 2;
        const pegY = h / 2 - skyBreathing - blockRowH / 2;

        for (let bi = 0; bi < GameData.BLOCK_COUNT; bi++) {
            const tabNode = makeNode(`BlockTab_${bi + 1}`, pegW, 44, this.drylandStage);
            tabNode.setPosition(pegStartX + bi * (pegW + pegGap), pegY, 0);
            const sp = tabNode.addComponent(Sprite);
            sp.sizeMode = Sprite.SizeMode.CUSTOM;
            sp.type = Sprite.Type.SIMPLE;
            sp.trim = false;
            const lbl = makeLabel(tabNode, `${bi + 1}区`, 15, '#4A2B12', pegW - 8, 24, HorizontalTextAlignment.CENTER);
            lbl.node.setPosition(0, 1, 0);
            const lockIc = makeNode('LockCorner', 22, 22, tabNode);
            lockIc.setPosition(pegW / 2 - 7, 15, 0);
            const lockSp = applyPanelSprite(lockIc, UIArt.BLOCK_LOCK_MINI, false);
            lockSp.trim = false;
            lockIc.active = false;
            const btn = tabNode.addComponent(Button);
            btn.transition = Button.Transition.SCALE;
            btn.zoomScale = 0.94;
            tabNode.on(Button.EventType.CLICK, () => {
                AudioManager.playClick();
                if (!GameState.S.blocks[bi].unlocked) {
                    this.showReclaimBlockModal(bi);
                } else {
                    GameState.setActiveBlock(bi);
                }
            });
            const setActiveState = (active: boolean, unlocked: boolean) => {
                const uiT = tabNode.getComponent(UITransform)!;
                if (active) {
                    uiT.setContentSize(78, 56);
                    loadSprite(sp, UIArt.BLOCK_TAB_ACTIVE_V2, false);
                    lbl.node.setPosition(-2, 0, 0);
                    lbl.color = hexColor('#5A3212');
                } else {
                    uiT.setContentSize(70, 44);
                    loadSprite(sp, UIArt.BLOCK_TAB_WOOD_V2, false);
                    lbl.node.setPosition(0, 1, 0);
                    lbl.color = hexColor('#4A2B12');
                }
                sp.color = unlocked || active ? new Color(255, 255, 255, 255) : hexColor('#E6DCD0', 245);
                lockIc.active = !unlocked;
            };
            this.blockTabs.push({ node: tabNode, sprite: sp, label: lbl, setActiveState });
        }

        // 3 cols x 4 rows TRUE 1-point perspective wooden raised beds (matching 01_main_farm.jpg)
        const naturalRowW = [158, 170, 181, 194];
        const naturalRowH = [94, 104, 112, 120];
        const naturalColStep = [165, 178, 192, 207];
        const naturalRowGap = [5, 5, 10];
        const totalNaturalH = naturalRowH.reduce((a, b) => a + b, 0) + naturalRowGap.reduce((a, b) => a + b, 0);

        const availH = Math.max(240, h - skyBreathing - blockRowH - strollerH - 34);
        const fit = Math.min(1.0, availH / totalNaturalH);
        let curTopY = pegY - blockRowH / 2 - 12;

        for (let row = 0; row < 4; row++) {
            const rw = Math.round(naturalRowW[row] * fit);
            const rh = Math.round(naturalRowH[row] * fit);
            const cStep = Math.round(naturalColStep[row] * fit);
            const y = curTopY - rh / 2;
            for (let col = 0; col < 3; col++) {
                const i = row * 3 + col;
                const x = (col - 1) * cStep;
                const card = new PlotCard(this.drylandStage, i, 'dryland', rw, rh);
                card.root.setPosition(x, y, 0);
                this.dryPlotCards.push(card);
            }
            curTopY -= rh + Math.round((naturalRowGap[row] || 0) * fit);
        }

        // Strolling Beasts & Home Visitors Bar tucked cleanly at bottom of stage
        this.strollerRow = makeNode('StrollerRow', w - 20, strollerH, this.drylandStage);
        this.strollerRow.setPosition(0, -h / 2 + strollerH / 2 + 2, 0);
        const sl = this.strollerRow.addComponent(Layout);
        sl.type = Layout.Type.HORIZONTAL;
        sl.spacingX = 8;
    }

    private buildChengnanStage(parent: Node, w: number, h: number): void {
        this.chengnanStage = makeNode('ChengnanStage', w, h, parent);

        // Positioned safely below top HUD & hanging signboards on all viewports
        const topPad = Math.min(196, Math.max(140, Math.floor(h * 0.21)));
        const hdrPill = makeNode('ChengnanHdr', 490, 34, this.chengnanStage);
        hdrPill.setPosition(64, h / 2 - topPad + 16, 0);
        applyPanelSprite(hdrPill, UIArt.HUD_CAPSULE, true);
        makeLabel(hdrPill, '城南荒田 · 36 块水田（天然润泽免浇水）', 15, '#FFFDF7', 470, 26, HorizontalTextAlignment.CENTER, false, '#462A15', 1.4);

        const plotW = 104;
        const gapX = 8;
        const gapY = 8;
        const beastRowH = 48;
        const availH = Math.max(300, h - topPad - beastRowH - 28);
        const plotH = Math.min(102, Math.max(48, Math.floor((availH - gapY * 5) / 6)));
        const gridTopY = h / 2 - topPad - 12 - plotH / 2;

        for (let i = 0; i < GameData.PADDY_PLOT_COUNT; i++) {
            const col = i % 6;
            const row = Math.floor(i / 6);
            const x = -(2.5 * (plotW + gapX)) + col * (plotW + gapX);
            const y = gridTopY - row * (plotH + gapY);
            const card = new PlotCard(this.chengnanStage, i, 'chengnan', plotW, plotH);
            card.root.setPosition(x, y, 0);
            this.paddyPlotCards.push(card);
        }

        this.chengnanBeastRow = makeNode('ChengnanBeasts', w - 20, beastRowH, this.chengnanStage);
        this.chengnanBeastRow.setPosition(0, -h / 2 + beastRowH / 2 + 2, 0);
        const cl = this.chengnanBeastRow.addComponent(Layout);
        cl.type = Layout.Type.HORIZONTAL;
        cl.spacingX = 10;
    }

    private resolveWorldPos(hint: string): Vec3 {
        if (hint.startsWith('plot:')) {
            const idx = parseInt(hint.slice(5), 10);
            const card = this.dryPlotCards[idx];
            if (card) return card.root.worldPosition.clone();
        } else if (hint.startsWith('paddy:')) {
            const idx = parseInt(hint.slice(6), 10);
            const card = this.paddyPlotCards[idx];
            if (card) return card.root.worldPosition.clone();
        } else if (hint.startsWith('beast:')) {
            const bid = hint.slice(6);
            const node = this.strollerNodes.get(bid);
            if (node && node.isValid && node.activeInHierarchy) return node.worldPosition.clone();
        } else if (hint === 'gold') {
            return this.goldPillNode.worldPosition.clone();
        }
        return this.node.worldPosition.clone();
    }

    private connectSignals(): void {
        GameState.on('state_changed', () => this.refreshAll());
        GameState.on('region_changed', () => this.refreshAll());
        GameState.on('block_changed', () => this.refreshAll());
        GameState.on('weather_changed', (w: string) => {
            this.valleyBg.setWeather(w);
            this.refreshTopLive();
        });
        GameState.on('plot_updated', (idx: number) => this.dryPlotCards[idx]?.refresh());
        GameState.on('paddy_plot_updated', (idx: number) => this.paddyPlotCards[idx]?.refresh());
        GameState.on('toast_requested', (msg: string, kind: string) => this.showToast(msg, kind));
        GameState.on('banner_requested', (title: string, sub: string) => this.showBanner(title, sub));
        GameState.on('floater_requested', (hint: string, text: string, kind: string) => this.showFloater(hint, text, kind));
        GameState.on('burst_requested', (hint: string, col: string, cnt: number) => {
            this.fxLayer.spawnBurst(this.resolveWorldPos(hint), col, cnt);
        });
        GameState.on('fly_coin_requested', (hint: string, cnt: number) => {
            const from = hint === 'panel' ? this.panelCtrl.navRoot.worldPosition.clone() : this.resolveWorldPos(hint);
            this.fxLayer.spawnFlyCoins(from, this.goldPillNode.worldPosition.clone(), cnt);
        });
        GameState.on('confetti_requested', (cnt: number) => this.fxLayer.spawnConfetti(cnt));
        GameState.on('beast_pop_requested', (bid: string) => {
            const n = this.strollerNodes.get(bid);
            if (n && n.isValid) {
                tween(n).to(0.08, { scale: new Vec3(1.12, 1.12, 1) }).to(0.1, { scale: new Vec3(1, 1, 1) }).start();
            }
        });
        GameState.on('story_dialog_requested', (script: StoryScript, tag: string) => this.storyDialog.startScript(script, tag));
        GameState.on('gift_picker_requested', (hid: string) => this.showGiftPickerModal(hid));
        GameState.on('reclaim_preview_requested', (kind: string, idx: number) => {
            if (kind === 'block') this.showReclaimBlockModal(idx);
        });
        GameState.on('game_won', () => this.showWinModal());
        GameState.on('beast_bubble_requested', (bid: string, text: string) => {
            const b = GameData.getBeast(bid);
            const wp = this.resolveWorldPos('beast:' + bid);
            this.fxLayer.showSpeechBubble(wp, b ? b.n : bid, text);
        });
        GameState.on('partner_bubble_requested', (hid: string, text: string) => {
            const name = hid === 'chen_qianqian' ? '陈芊芊' : '青禾';
            const wp = this.resolveWorldPos('beast:' + hid);
            this.fxLayer.showSpeechBubble(wp, name, text);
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
        this.dayWeatherLbl.string = `第${GameState.S.day}天\n${wdef.icon}`;
        this.speedBtn.label.string = `${GameState.S.settings.speed}x`;
        this.soundBtn.sprite.color = GameState.S.settings.sound ? new Color(255, 255, 255, 255) : hexColor('#9A8F82', 210);
        this.bgmBtn.sprite.color = AudioManager.bgmEnabled ? new Color(255, 255, 255, 255) : hexColor('#9A8F82', 210);
    }

    private refreshAll(): void {
        if (!GameState.S) return;
        this.refreshTopLive();

        const reg = GameState.S.active_region;
        for (const m of GameData.MAPS) {
            const btn = this.mapBtns.get(m.id);
            if (!btn) continue;
            const unlk = GameState.isRegionUnlocked(m.id);
            btn.label.string = unlk ? m.n : `${m.n}(Lv.${m.unlock})`;
            btn.setActiveState(m.id === reg, unlk);
        }

        this.drylandStage.active = reg === 'dryland';
        this.townStageUI.root.active = reg === 'town';
        this.chengnanStage.active = reg === 'chengnan';
        if (this.mapSignRoot) {
            this.mapSignRoot.setPosition(0, this.hudY - 138, 0);
        }
        this.valleyBg.setRegionAndWeather(reg, GameState.S.weather);
        if (!this.isLoadingOverlayActive) {
            AudioManager.setRegion(reg);
        }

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
    }

    private refreshBlockBar(): void {
        const activeBi = GameState.S.active_block;
        for (let bi = 0; bi < GameData.BLOCK_COUNT; bi++) {
            const info = GameState.getBlockInfo(bi);
            const tab = this.blockTabs[bi];
            if (!info.unlocked) {
                tab.label.string = `${bi + 1}区`;
                tab.setActiveState(false, false);
            } else {
                const readyMark = info.ready > 0 ? `★${info.ready}` : '';
                tab.label.string = `${bi + 1}区${readyMark}`;
                tab.setActiveState(bi === activeBi, true);
            }
        }
    }

    private refreshStrollers(): void {
        destroyChildren(this.strollerRow);
        this.strollerNodes.clear();
        const beasts = GameState.getOwnedBeasts().filter((b) => b.habitat === 'dryland');
        for (const b of beasts) {
            const card = makeButton(this.strollerRow, 126, 46, `${b.n} 轻戳`, 'ghost', 14, () => GameState.petBeast(b.id));
            const ic = makeNode('Ic', 26, 26, card.node);
            ic.setPosition(-38, 0, 0);
            loadSprite(ic.addComponent(Sprite), GameData.beastIconRes(b.id));
            card.label.node.setPosition(14, 0, 0);
            this.strollerNodes.set(b.id, card.node);
        }

        const visitors = GameState.getActiveHomeVisitors();
        for (const hid of visitors) {
            const name = hid === 'chen_qianqian' ? '陈芊芊' : '青禾';
            const card = makeButton(this.strollerRow, 126, 46, `${name} 叙话`, 'leaf', 14, () => {
                AudioManager.playClick();
                GameState.interactHeroineAtHome(hid);
            });
            this.strollerNodes.set(hid, card.node);
        }
    }

    private refreshChengnanBeasts(): void {
        destroyChildren(this.chengnanBeastRow);
        this.strollerNodes.clear();
        const beasts = GameState.getOwnedBeasts().filter((b) => b.habitat === 'paddy');
        for (const b of beasts) {
            const card = makeButton(this.chengnanBeastRow, 148, 42, `${b.n} · 轻戳`, 'water', 14, () => GameState.petBeast(b.id));
            this.strollerNodes.set(b.id, card.node);
        }
    }

    private refreshHotbar(): void {
        destroyChildren(this.hotbarRow);
        const reg = GameState.S.active_region;
        const isTown = reg === 'town';
        this.bottomControlsRow.active = !isTown;
        if (isTown) return;

        const showWater = reg === 'dryland';
        const showFert = reg === 'dryland' && GameState.S.level >= GameData.FERTILIZER_UNLOCK_LEVEL;
        this.waterAllBtn.node.active = showWater;
        this.fertAllBtn.node.active = showFert;
        this.harvestAllBtn.node.active = true;
        if (showWater && showFert) {
            this.waterAllBtn.node.setPosition(-10, 56, 0);
            this.fertAllBtn.node.setPosition(-48, -32, 0);
            this.harvestAllBtn.node.setPosition(55, -25, 0);
        } else if (showWater) {
            this.waterAllBtn.node.setPosition(-14, 48, 0);
            this.harvestAllBtn.node.setPosition(55, -25, 0);
        } else {
            this.harvestAllBtn.node.setPosition(44, -18, 0);
        }

        const crops = GameData.getCropsByTerrain(reg === 'chengnan' ? 'water' : 'dryland');
        const selKey: 'sel' | 'sel_water' = reg === 'chengnan' ? 'sel_water' : 'sel';
        const curSel = GameState.S[selKey];
        const slotW = 90;

        crops.forEach((c) => {
            const unlk = GameState.S.level >= c.unlock;
            const cnt = GameState.S.seeds[c.id] || 0;
            const isSel = c.id === curSel && unlk;

            const item = makeNode(`Seed_${c.id}`, slotW, 110, this.hotbarRow);

            const ringSize = isSel ? 86 : 76;
            const ring = makeNode('Ring', ringSize, ringSize, item);
            ring.setPosition(0, 10, 0);
            const ringSp = applyPanelSprite(ring, isSel ? UIArt.SEED_SLOT_ACTIVE_V2 : UIArt.SEED_SLOT_RING_V2, false);
            ringSp.trim = false;
            if (!unlk) ringSp.color = hexColor('#CFC6B8', 220);

            const ic = makeNode('Ic', 46, 46, ring);
            const sp = ic.addComponent(Sprite);
            loadSprite(sp, GameData.cropIconRes(c.id, 2), false);
            if (!unlk) sp.color = hexColor('#8F877A', 175);

            const cntBadge = makeNode('Cnt', 38, 18, ring);
            cntBadge.setPosition(22, -24, 0);
            drawBox(cntBadge, 38, 18, isSel ? '#C87822' : '#5A381CE8', '#F2D69A', 9, 1.2);
            makeLabel(
                cntBadge,
                unlk ? `×${cnt}` : `L${c.unlock}`,
                13,
                '#FFFDF5',
                34,
                16,
                HorizontalTextAlignment.CENTER
            );

            makeLabel(
                item,
                c.n,
                14,
                isSel ? '#6E3C0C' : UITheme.COL_WOOD_DARK,
                slotW - 4,
                20,
                HorizontalTextAlignment.CENTER
            ).node.setPosition(0, -38, 0);

            const btn = item.addComponent(Button);
            btn.transition = Button.Transition.SCALE;
            btn.zoomScale = 0.93;
            item.on(Button.EventType.CLICK, () => {
                if (!unlk) {
                    GameState.emit('toast_requested', `Lv.${c.unlock} 解锁「${c.n}」`, 'warn');
                    return;
                }
                GameState.S[selKey] = c.id;
                AudioManager.playClick();
                this.refreshHotbar();
            });
        });

        this.hotbarHintL.active = crops.length > 4;
        this.hotbarHintR.active = crops.length > 4;
        this.hotbarRow.getComponent(Layout)?.updateLayout(true);
        this.hotbarScroll.scroll.scrollToLeft(0);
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

    private toggleBgm(): void {
        const next = !AudioManager.bgmEnabled;
        AudioManager.setBgmEnabled(next);
        GameState.S.settings.bgm = next;
        GameState.saveSoon();
        this.refreshTopLive();
    }

    private onKeyDown(ev: EventKeyboard): void {
        if (this.storyDialog.visible) {
            if (ev.keyCode === KeyCode.SPACE || ev.keyCode === KeyCode.ENTER || ev.keyCode === KeyCode.ESCAPE) {
                this.storyDialog.advance();
            }
            return;
        }
        if (ev.keyCode === KeyCode.ESCAPE) {
            if (this.modalLayer.active && this.modalDismissible) {
                this.closeModal();
                return;
            }
            if (this.panelCtrl.isOpen) {
                this.panelCtrl.close();
                return;
            }
        }
        if (this.modalLayer.active || this.panelCtrl.isOpen) return;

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
                    const selKey: 'sel' | 'sel_water' = reg === 'chengnan' ? 'sel_water' : 'sel';
                    GameState.S[selKey] = crops[idx].id;
                    AudioManager.playClick();
                    this.refreshHotbar();
                }
            }
        }
    }

    private showToast(msg: string, kind = 'info'): void {
        if (this.toastLayer.children.length >= 3) {
            const oldest = this.toastLayer.children[0];
            oldest.removeFromParent();
            if (oldest.isValid) oldest.destroy();
        }
        // Re-index remaining toasts smoothly upward after evicting oldest
        this.toastLayer.children.forEach((child, i) => {
            child.setPosition(0, -i * 70, 0);
        });
        const pillMap: Record<string, { res: string; outline: string }> = {
            ok: { res: UIArt.BTN_PILL_GREEN_V2, outline: '#1F4A1A' },
            warn: { res: UIArt.BTN_BAR_GOLD_V2, outline: '#6E3C0C' },
            bad: { res: UIArt.BTN_PILL_RED_V2, outline: '#6B1F16' },
            info: { res: UIArt.BTN_PILL_WOOD_V2, outline: '#462A15' },
        };
        const style = pillMap[kind] || pillMap.info;
        const tNode = makeNode('Toast', 620, 62, this.toastLayer);
        const idx = this.toastLayer.children.length - 1;
        tNode.setPosition(0, -idx * 70, 0);
        const sp = applyPanelSprite(tNode, style.res, true);
        sp.trim = false;
        makeLabel(tNode, msg, 23, '#FFFDF7', 572, 48, HorizontalTextAlignment.CENTER, false, style.outline, 2.0);
        const op = tNode.addComponent(UIOpacity);
        op.opacity = 255;
        tNode.setScale(new Vec3(0.92, 0.92, 1));
        tween(tNode).to(0.12, { scale: new Vec3(1, 1, 1) }, { easing: 'backOut' }).start();
        tween(op).delay(2.2).to(0.45, { opacity: 0 }).call(() => { if (tNode.isValid) tNode.destroy(); }).start();
    }

    private showBanner(title: string, sub: string): void {
        if (this.bannerNode.active && this.bannerTimer > 0) {
            this.bannerQueue.push({ title, sub });
            return;
        }
        this.bannerTitleLbl.string = title;
        this.bannerSubLbl.string = sub;
        this.bannerNode.active = true;
        this.bannerNode.setScale(new Vec3(0.94, 0.94, 1));
        tween(this.bannerNode).to(0.14, { scale: new Vec3(1, 1, 1) }, { easing: 'backOut' }).start();
        this.bannerTimer = 4.0;
    }

    private showFloater(hint: string, text: string, kind: string): void {
        const pos = this.resolveWorldPos(hint);
        const fn = makeNode('Floater', 240, 38, this.node);
        fn.setWorldPosition(pos);
        const col = kind === 'crit' ? '#D97706' : (kind === 'water' ? '#0284C7' : '#2E7D32');
        makeLabel(fn, text, 22, col, 240, 34, HorizontalTextAlignment.CENTER, false, '#FFFDF7', 2.0);
        const op = fn.addComponent(UIOpacity);
        tween(fn).by(0.85, { position: new Vec3(0, 48, 0) }).start();
        tween(op).delay(0.35).to(0.5, { opacity: 0 }).call(() => { if (fn.isValid) fn.destroy(); }).start();
    }

    /**
     * Unified v2 wood-frame + torn-parchment modal matching the drawer art direction (drawer_wood_frame_v2 + drawer_parchment_bg_v2).
     */
    private openModal(w: number, h: number, dismissible = true, title = ''): Node {
        this.modalDismissible = dismissible;
        Tween.stopAllByTarget(this.modalCard);
        destroyChildren(this.modalCard);
        const oldSp = this.modalCard.getComponent(Sprite);
        if (oldSp) oldSp.spriteFrame = null;
        this.modalCard.getComponent(UITransform)!.setContentSize(w, h);

        // 1. Inner torn-edge parchment sheet sized proportionally so edges tuck strictly inside the wood frame beams
        const parchW = Math.round(w * 0.928);
        const parchH = Math.round(h * 0.874);
        const parchY = Math.round(-h * 0.019);
        const parch = makeNode('ModalParchment', parchW, parchH, this.modalCard);
        parch.setPosition(0, parchY, 0);
        const parchSp = applyPanelSprite(parch, UIArt.DRAWER_PARCHMENT_BG_V2, false);
        parchSp.trim = false;

        // 2. Outer hand-drawn wooden frame with vines, sleeping-cat plaque & circular X close button
        const wood = makeNode('ModalWoodFrame', w, h, this.modalCard);
        const woodSp = applyPanelSprite(wood, UIArt.DRAWER_WOOD_FRAME_V2, false);
        woodSp.trim = false;

        // 3. Plaque title aligned inside the top-left sleeping-cat wooden plaque
        if (title) {
            const titleLbl = makeLabel(
                this.modalCard,
                title,
                21,
                '#FFF6DC',
                Math.round(w * 0.34),
                34,
                HorizontalTextAlignment.CENTER,
                false,
                '#47220B',
                2.0
            );
            titleLbl.overflow = Label.Overflow.SHRINK;
            titleLbl.node.setPosition(-w * 0.21, h / 2 - Math.round(h * 0.055), 0);
        }

        // 4. Interactive close hitbox aligned over the frame's top-right hand-drawn circular X button
        if (dismissible) {
            const closeHit = makeNode('ModalCloseBtn', 64, 64, this.modalCard);
            closeHit.setPosition(w / 2 - Math.round(w * 0.075), h / 2 - Math.round(h * 0.055), 0);
            const cBtn = closeHit.addComponent(Button);
            cBtn.transition = Button.Transition.SCALE;
            cBtn.zoomScale = 0.9;
            closeHit.on(Button.EventType.CLICK, () => {
                AudioManager.playClick();
                this.closeModal();
            });
        }

        this.modalLayer.active = true;
        this.modalCard.setScale(new Vec3(0.92, 0.92, 1));
        tween(this.modalCard).to(0.14, { scale: new Vec3(1, 1, 1) }, { easing: 'backOut' }).start();
        return this.modalCard;
    }

    /** Olive-leaf vine section divider matching the v2 drawer headers. */
    private addModalVineDivider(parent: Node, title: string, y: number): void {
        const row = makeNode('ModalDivider', 460, 32, parent);
        row.setPosition(0, y, 0);
        const tLbl = makeLabel(row, title, 18, '#4E2C12', 180, 28, HorizontalTextAlignment.CENTER);
        tLbl.overflow = Label.Overflow.NONE;
        const halfGap = Math.max(46, Math.round(title.length * 10 + 18));
        const leftV = makeNode('VineL', 112, 22, row);
        leftV.setPosition(-halfGap - 56, 0, 0);
        applyPanelSprite(leftV, UIArt.DIVIDER_VINE_LEFT, false).trim = false;
        const rightV = makeNode('VineR', 112, 22, row);
        rightV.setPosition(halfGap + 56, 0, 0);
        applyPanelSprite(rightV, UIArt.DIVIDER_VINE_RIGHT, false).trim = false;
    }

    private closeModal(): void {
        this.modalLayer.active = false;
        destroyChildren(this.modalCard);
    }

    private showWelcomeModal(): void {
        const card = this.openModal(636, 486, false, '山海 · 灵田');
        this.addModalVineDivider(card, '欢迎来到山海灵田', 132);

        const body = '在这座温暖治愈的山海小谷里：\n• 开垦灵田、种植山海灵草，随晴阴雨天照料田地\n• 建造工坊炼丹酿造，收益翻倍\n• 领养腓腓、当康、耳鼠、毕方、九尾狐等山海异兽\n• Lv.6 解锁灵谷镇，结识陈芊芊与青禾，Lv.7 解锁城南 36 块水田！';
        makeLabel(card, body, 16, UITheme.COL_INK, 500, 190, HorizontalTextAlignment.LEFT, true).node.setPosition(0, 6, 0);
        makeButton(card, 260, 50, '踏入山海灵田', 'prime', 17, () => {
            AudioManager.playClick();
            GameState.S.seenWelcome = true;
            GameState.saveSoon();
            this.closeModal();
            GameState.triggerPrologueIfNeeded();
        }).node.setPosition(0, -148, 0);
    }

    private showMenuModal(): void {
        const card = this.openModal(596, 496, true, '山海 · 菜单');
        this.addModalVineDivider(card, '谷主事务', 134);

        const menuBtnW = 368;
        const menuBtnH = 52;
        makeButton(card, menuBtnW, menuBtnH, '兑换码', 'prime', 16, () => this.showRedeemModal()).node.setPosition(0, 64, 0);
        makeButton(card, menuBtnW, menuBtnH, '玩法指南与快捷键', 'water', 16, () => this.showGuideModal()).node.setPosition(0, -6, 0);
        makeButton(card, menuBtnW, menuBtnH, '立即保存进度', 'leaf', 16, () => {
            GameState.saveGame();
            GameState.emit('toast_requested', '进度已保存', 'ok');
            this.closeModal();
        }).node.setPosition(0, -76, 0);
        makeButton(card, menuBtnW, menuBtnH, '重置山谷存档', 'danger', 16, () => this.showConfirmRestartModal()).node.setPosition(0, -146, 0);
    }

    private showRedeemModal(): void {
        const card = this.openModal(596, 396, true, '山海 · 兑换');
        this.addModalVineDivider(card, '输入兑换码', 94);

        const ebBg = makeNode('EditBg', 410, 52, card);
        ebBg.setPosition(0, 18, 0);
        drawBox(ebBg, 410, 52, '#FFFDF7', '#B89468', 12, 2.0, 1);
        const eb = ebBg.addComponent(EditBox);
        // Remove Cocos EditBox's auto-created default white "label" nodes before binding custom styled labels
        ebBg.getChildByName('TEXT_LABEL')?.destroy();
        ebBg.getChildByName('PLACEHOLDER_LABEL')?.destroy();
        const textLbl = makeLabel(ebBg, '', 17, UITheme.COL_INK, 376, 38, HorizontalTextAlignment.LEFT);
        const phLbl = makeLabel(ebBg, '请输入兑换码', 16, UITheme.COL_INKS, 376, 38, HorizontalTextAlignment.LEFT);
        eb.textLabel = textLbl;
        eb.placeholderLabel = phLbl;
        eb.placeholder = '请输入兑换码';
        eb.maxLength = 24;

        const msgLbl = makeLabel(card, '', 16, UITheme.COL_PERSIM_DARK, 460, 30, HorizontalTextAlignment.CENTER);
        msgLbl.node.setPosition(0, -34, 0);

        makeButton(card, 168, 46, '立即兑换', 'prime', 15, () => {
            const res = GameState.redeemCode(eb.string);
            msgLbl.string = res.msg;
        }).node.setPosition(-96, -100, 0);
        makeButton(card, 148, 46, '返回菜单', 'ghost', 15, () => this.showMenuModal()).node.setPosition(96, -100, 0);
    }

    private showConfirmRestartModal(): void {
        const card = this.openModal(566, 356, true, '山海 · 警示');
        this.addModalVineDivider(card, '重置山谷存档', 72);
        makeLabel(card, '所有灵田、金币、工坊与剧情进度将清空重新开始，确定要重置吗？', 15, UITheme.COL_INK, 430, 56, HorizontalTextAlignment.CENTER, true).node.setPosition(0, 4, 0);
        makeButton(card, 160, 46, '确认重置', 'danger', 15, () => {
            GameState.resetGame();
            this.closeModal();
            this.refreshAll();
        }).node.setPosition(-96, -86, 0);
        makeButton(card, 160, 46, '取消', 'ghost', 15, () => this.showMenuModal()).node.setPosition(96, -86, 0);
    }

    private showGuideModal(): void {
        const card = this.openModal(636, 516, true, '山海 · 指南');
        this.addModalVineDivider(card, '玩法指南与快捷键', 146);
        const guide =
            '【操作指南】\n' +
            '• 底部 5 个页签可展开「集市 / 工坊 / 灵兽 / 建设 / 目标」抽屉\n' +
            '• 旱地点击顺序：开垦 → 驱虫 → 播种 → 收获 → 浇水 → 施肥\n' +
            '• Lv.6 解锁灵谷镇（G土匠升级黑/红土、阶梯店铺、陈芊芊与青禾剧情）\n' +
            '• Lv.7 解锁城南荒田（36块水田，水系灵草联动灵谷镇隐藏店铺）\n\n' +
            '【桌面快捷键】\n' +
            '◀ / ▶ 切换地图 · 1~6 选种 · W 浇水 · F 施肥 · H 收获 · M 静音 · Esc 收起';
        makeLabel(card, guide, 16, UITheme.COL_INK, 520, 268, HorizontalTextAlignment.LEFT, true).node.setPosition(0, -2, 0);
        makeButton(card, 190, 46, '我知道了', 'prime', 15, () => this.closeModal()).node.setPosition(0, -172, 0);
    }

    private showGiftPickerModal(heroineId: string): void {
        const hdef = StoryData.getHeroine(heroineId);
        if (!hdef) return;
        const card = this.openModal(616, 516, true, '山海 · 赠礼');
        this.addModalVineDivider(card, `赠礼给 ${hdef.name}`, 148);

        const sv = makeScrollView(card, 510, 276, 8, 8);
        sv.root.setPosition(0, -10, 0);
        let any = false;
        for (const id of GameData.INV_ORDER) {
            const qty = GameState.S.inv[id] || 0;
            if (qty <= 0) continue;
            any = true;
            const row = makeNode('GiftRow', 492, 52, sv.content);
            applyPanelSprite(row, UIArt.DRAWER_CARD_SLOT_V2, true).trim = false;
            makeLabel(row, `${GameState.ITEMS[id].n} ×${qty}`, 15, UITheme.COL_INK, 310, 28, HorizontalTextAlignment.LEFT).node.setPosition(-72, 0, 0);
            makeButton(row, 112, 38, '赠送', 'leaf', 16, () => {
                this.closeModal();
                GameState.giftItemToHeroine(heroineId, id);
            }).node.setPosition(176, 0, 0);
        }
        if (!any) {
            makeLabel(sv.content, '仓库里还没有可赠送的灵草或丹炉成品哦～', 16, UITheme.COL_INKS, 480, 50, HorizontalTextAlignment.CENTER);
        }
        makeButton(card, 176, 46, '先不送了', 'ghost', 16, () => this.closeModal()).node.setPosition(0, -186, 0);
    }

    private showLoadingOverlay(): void {
        const m = AdaptManager.metrics;
        const ov = makeNode('LoadingOverlay', m.visibleW, m.visibleH, this.node);
        addBlocker(ov);
        // No opaque solid-color backdrop: keep LoadingOverlay completely transparent behind splash_shanhai.jpg
        const op = ov.addComponent(UIOpacity);
        op.opacity = 255;
        this.loadingOverlay = ov;
        this.isLoadingOverlayActive = true;
        AudioManager.playLoadingBgm();

        // Full-bleed aspect-fill cover matching first-screen.js
        const coverScale = Math.max(m.visibleW / 720, m.visibleH / 1280);
        const bgW = Math.ceil(720 * coverScale);
        const bgH = Math.ceil(1280 * coverScale);
        const splashNode = makeNode('SplashBg', bgW, bgH, ov);
        const splashSp = splashNode.addComponent(Sprite);
        splashSp.sizeMode = Sprite.SizeMode.CUSTOM;
        splashSp.type = Sprite.Type.SIMPLE;
        splashSp.trim = false;

        let splashLoaded = false;
        const loadSplashFromResourcesFallback = () => {
            if (splashLoaded) return;
            splashLoaded = true;
            if (splashSp && splashSp.isValid) {
                loadSprite(splashSp, UIArt.SPLASH_SHANHAI, false);
            }
        };

        // Load splash_shanhai.jpg directly from main package root on WeChat/Kuaishou (already cached by first-screen.js, zero subpackage wait!)
        const g = globalThis as any;
        const miniApi = g.wx || g.ks;
        if (miniApi && typeof miniApi.createImage === 'function') {
            try {
                const img = miniApi.createImage();
                img.onload = () => {
                    if (splashLoaded || !splashSp || !splashSp.isValid) return;
                    splashLoaded = true;
                    const imgAsset = new ImageAsset(img);
                    const tex = new Texture2D();
                    tex.image = imgAsset;
                    const sf = new SpriteFrame();
                    sf.texture = tex;
                    splashSp.spriteFrame = sf;
                    splashSp.sizeMode = Sprite.SizeMode.CUSTOM;
                    splashSp.type = Sprite.Type.SIMPLE;
                    splashSp.trim = false;
                };
                img.onerror = () => loadSplashFromResourcesFallback();
                img.src = 'splash_shanhai.jpg';
            } catch (_e) {
                loadSplashFromResourcesFallback();
            }
        } else {
            loadSplashFromResourcesFallback();
        }

        // Progress bar aligned with first-screen.js (NDC heightOffset = -0.8, widthRatio = 0.5)
        const barW = Math.round(m.visibleW * 0.5);
        const barH = 12;
        const barY = Math.round(-m.visibleH * 0.4);

        const statusLbl = makeLabel(
            ov,
            '正在加载山海画卷... 0%',
            16,
            '#FFFDF5',
            Math.max(360, barW + 80),
            26,
            HorizontalTextAlignment.CENTER,
            false,
            '#1E3A24',
            1.8
        );
        statusLbl.node.setPosition(0, barY + 24, 0);

        const bar = makeProgressBar(ov, barW, barH, '#F2C65C', '#19341C8C');
        bar.root.setPosition(0, barY, 0);
        bar.setProgress(0.05);

        let targetProg = 0.05;
        let shownProg = 0.05;
        let assetsReady = false;
        let minTimePassed = false;
        let dismissed = false;

        const progTicker = { t: 0 };
        const finish = () => {
            if (dismissed) return;
            dismissed = true;
            Tween.stopAllByTarget(progTicker);
            bar.setProgress(1);
            statusLbl.string = '加载完成，即将进入山谷';
            this.refreshAll();
            this.isLoadingOverlayActive = false;
            AudioManager.setRegion(GameState.S.active_region);
            tween(op)
                .delay(0.18)
                .to(0.36, { opacity: 0 })
                .call(() => {
                    if (ov.isValid) ov.destroy();
                    if (this.loadingOverlay === ov) this.loadingOverlay = null;
                    if (!GameState.S.seenWelcome) {
                        this.showWelcomeModal();
                    } else {
                        GameState.triggerPrologueIfNeeded();
                    }
                })
                .start();
        };

        const tryFinish = () => {
            if (assetsReady && minTimePassed && shownProg >= 0.99) {
                finish();
            }
        };

        // Smoothly interpolate displayed progress toward actual resource loading ratio
        tween(progTicker)
            .repeatForever(
                tween(progTicker)
                    .to(0.05, { t: 1 }, {
                        onUpdate: () => {
                            const step = assetsReady ? 0.14 : 0.08;
                            shownProg = Math.min(targetProg, shownProg + Math.max(0.008, (targetProg - shownProg) * step));
                            if (assetsReady && targetProg >= 1 && shownProg > 0.96) shownProg = 1;
                            bar.setProgress(shownProg);
                            const pct = Math.min(100, Math.round(shownProg * 100));
                            statusLbl.string = assetsReady && pct >= 100
                                ? '加载完成，即将进入山谷'
                                : `正在加载山海画卷... ${pct}%`;
                            tryFinish();
                        },
                    })
            )
            .start();

        // Minimum smooth display time (0.5s) + safety fallback timeout (15s)
        this.scheduleOnce(() => {
            minTimePassed = true;
            tryFinish();
        }, 0.5);
        this.scheduleOnce(() => {
            if (!dismissed) {
                assetsReady = true;
                targetProg = 1;
                minTimePassed = true;
                finish();
            }
        }, 15);

        preloadUIArt(
            (loaded, total) => {
                const ratio = total > 0 ? loaded / total : 1;
                targetProg = Math.max(targetProg, 0.05 + ratio * 0.95);
            },
            () => {
                assetsReady = true;
                targetProg = 1;
                tryFinish();
            }
        );
    }

    private showReclaimBlockModal(bi: number): void {
        if (!GameState.S || bi < 0 || bi >= GameData.BLOCK_COUNT) return;
        if (GameState.S.blocks[bi].unlocked) {
            GameState.setActiveBlock(bi);
            return;
        }
        const cost = GameData.BLOCK_COSTS[bi];
        const gold = GameState.S.gold;
        const canAfford = gold >= cost;

        const card = this.openModal(628, 540, true, `第 ${bi + 1} 大格`);
        this.addModalVineDivider(card, '荒地勘探', 158);

        makeLabel(
            card,
            '共 12 块未开垦荒田待开垦 · 支付费用即可全部开垦',
            16,
            '#6E4C2D',
            540,
            26,
            HorizontalTextAlignment.CENTER
        ).node.setPosition(0, 186, 0);

        const previewBox = makeNode('ReclaimPreviewGrid', 488, 224, card);
        previewBox.setPosition(0, 54, 0);
        drawBox(previewBox, 488, 224, '#EFE2C9', '#CDB28C', 16, 1.8);

        const cellW = 112;
        const cellH = 44;
        const gapX = 10;
        const gapY = 8;
        const startX = -((3 * cellW + 2 * gapX) / 2) + cellW / 2;
        const startY = ((4 * cellH + 3 * gapY) / 2) - cellH / 2;
        for (let r = 0; r < 4; r++) {
            for (let c = 0; c < 3; c++) {
                const cell = makeNode(`P_${r}_${c}`, cellW, cellH, previewBox);
                cell.setPosition(startX + c * (cellW + gapX), startY - r * (cellH + gapY), 0);
                drawBox(cell, cellW, cellH, '#DFD2B8', '#B89E79', 8, 1.3);
                const lockIc = makeNode('Lock', 18, 18, cell);
                lockIc.setPosition(-28, 0, 0);
                loadSprite(lockIc.addComponent(Sprite), UIArt.BLOCK_LOCK_MINI, false);
                makeLabel(cell, '未开垦', 14, '#6E4C2D', 62, 22, HorizontalTextAlignment.CENTER).node.setPosition(10, 0, 0);
            }
        }

        const feeCard = makeNode('FeeCard', 488, 62, card);
        feeCard.setPosition(0, -104, 0);
        drawBox(feeCard, 488, 62, '#FDF7EA', canAfford ? '#D2B892' : '#C98A7A', 12, 1.5);
        makeLabel(
            feeCard,
            `全部开垦费用：${GameData.fmtNum(cost)} 金币`,
            16,
            UITheme.COL_WOOD_DARK,
            260,
            26,
            HorizontalTextAlignment.LEFT
        ).node.setPosition(-96, 12, 0);
        makeLabel(
            feeCard,
            canAfford
                ? `当前持有 ${GameData.fmtNum(gold)} 金币（条件已满足）`
                : `当前持有 ${GameData.fmtNum(gold)} 金币（还差 ${GameData.fmtNum(cost - gold)} 金）`,
            13,
            canAfford ? UITheme.COL_LEAF_DARK : UITheme.COL_BAD,
            450,
            22,
            HorizontalTextAlignment.LEFT
        ).node.setPosition(-1, -14, 0);

        makeButton(card, 180, 48, '暂不开垦', 'ghost', 15, () => {
            AudioManager.playClick();
            this.closeModal();
        }).node.setPosition(-144, -184, 0);

        const confirmBtn = makeButton(
            card,
            284,
            48,
            canAfford ? `支付 ${GameData.fmtNum(cost)} 金 · 全部开垦` : '金币不足',
            canAfford ? 'prime' : 'ghost',
            15,
            () => {
                if (!canAfford) {
                    AudioManager.playError();
                    GameState.emit('toast_requested', `金币不足，还差 ${GameData.fmtNum(cost - gold)} 金币`, 'bad');
                    return;
                }
                const ok = GameState.unlockBlock(bi);
                if (ok) {
                    this.closeModal();
                    GameState.setActiveBlock(bi);
                    this.fxLayer.spawnConfetti(34);
                    this.fxLayer.spawnFlyCoins(this.goldPillNode.worldPosition.clone(), this.node.worldPosition.clone(), 6);
                    this.showBanner(`开垦礼成 · 第 ${bi + 1} 大格`, '12 块全新灵田已就绪，支持黄土 → 黑土 → 红土升级！');
                }
            }
        );
        confirmBtn.node.setPosition(98, -184, 0);
        if (!canAfford) confirmBtn.setStyle('ghost', true, true);
    }

    private showWinModal(): void {
        const card = this.openModal(616, 410, true, '山海 · 谷主');
        this.addModalVineDivider(card, '恭喜达成山海谷主', 102);
        const msg = `累计经营收入：${GameData.fmtNum(GameState.S.stats.earned)} 金币\n灵谷镇 G土匠已为你解锁「灵蕴红土」最高阶地脉升级，继续经营山海灵田吧！`;
        makeLabel(card, msg, 15, UITheme.COL_INK, 480, 110, HorizontalTextAlignment.CENTER, true).node.setPosition(0, -2, 0);
        makeButton(card, 210, 48, '继续经营山谷', 'prime', 16, () => this.closeModal()).node.setPosition(0, -118, 0);
    }
}
