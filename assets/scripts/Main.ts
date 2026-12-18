import {
    _decorator,
    Button,
    Color,
    Component,
    EditBox,
    EventKeyboard,
    HorizontalTextAlignment,
    Input,
    input,
    KeyCode,
    Label,
    Layout,
    Layers,
    Node,
    Sprite,
    Tween,
    tween,
    UIOpacity,
    UITransform,
    Vec3,
    view,
} from 'cc';
import { AdaptManager } from './core/AdaptManager';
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
    makeLabel,
    makeNode,
    makeOrbButton,
    makeProgressBar,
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
    private speedBtn!: { node: Node; label: Label };
    private soundBtn!: { node: Node; label: Label };
    private bgmBtn!: { node: Node; label: Label };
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
    private hotbarRow!: Node;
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

    private liveTickAcc = 0;

    onLoad(): void {
        this.node.layer = Layers.Enum.UI_2D;
        preloadUIArt();
        AdaptManager.refresh();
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
        this.refreshAll();
        this.valleyBg.setWeather(GameState.S.weather);
        if (!GameState.S.seenWelcome) {
            this.showWelcomeModal();
        } else {
            GameState.triggerPrologueIfNeeded();
        }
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
        const capOffset = m.capsuleLeftOffset > 0 ? 48 : 0;
        const topY = visH / 2 - m.topInset - capOffset;
        const botY = -visH / 2 + m.bottomInset;

        // 1. Illustrated Weather-Reactive Ghibli Valley Background
        this.valleyBg = new ValleyBackground(root, visW, visH);

        // 2. Airy Ghibli Top HUD (overlapping Lv medallion + tucked coin capsule + day tag + 4 round wood buttons)
        const hudY = topY - 46;
        const topHud = makeNode('TopHUD', 704, 88, root);
        topHud.setPosition(0, hudY, 0);

        // Coin Capsule tucked snugly behind LvBadge on the left
        this.goldPillNode = makeNode('GoldPill', 168, 42, topHud);
        this.goldPillNode.setPosition(-212, 14, 0);
        applyPanelSprite(this.goldPillNode, UIArt.HUD_CAPSULE, true);
        const coinIc = makeNode('Coin', 26, 26, this.goldPillNode);
        coinIc.setPosition(-44, 0, 0);
        loadSprite(coinIc.addComponent(Sprite), 'textures/svg/ui_coin');
        this.goldLbl = makeLabel(this.goldPillNode, '120', 18, '#FFFDF5', 100, 28, HorizontalTextAlignment.RIGHT, false, '#462A15', 1.8);
        this.goldLbl.node.setPosition(24, 1, 0);

        // Day & Weather Parchment Tag snugly tucked under Coin Capsule
        const dwNode = makeNode('DayWeather', 146, 26, topHud);
        dwNode.setPosition(-208, -16, 0);
        applyPanelSprite(dwNode, UIArt.CARD_PARCHMENT, true);
        this.dayWeatherLbl = makeLabel(dwNode, '第1天 晴', 12, UITheme.COL_WOOD_DARK, 136, 22, HorizontalTextAlignment.CENTER);

        // Wooden Level Medallion overlapping left edge of GoldPill
        const lvBadge = makeNode('LvBadge', 84, 84, topHud);
        lvBadge.setPosition(-304, 0, 0);
        applyPanelSprite(lvBadge, UIArt.BADGE_LEVEL, false);
        this.lvLbl = makeLabel(lvBadge, 'Lv.1', 18, '#FFFDF5', 66, 28, HorizontalTextAlignment.CENTER, false, '#462A15', 1.9);
        this.lvLbl.node.setPosition(0, 7, 0);
        this.xpBar = makeProgressBar(lvBadge, 50, 6, '#8CD95B', '#3A2110');
        this.xpBar.root.setPosition(0, -15, 0);

        // Center-Right Round Wooden Control Buttons (keeping right side open for WeChat capsule)
        this.speedBtn = makeRoundWoodButton(topHud, 44, '1×', 14, () => {
            AudioManager.playClick();
            const cur = GameState.S.settings.speed;
            GameState.S.settings.speed = cur === 1 ? 2 : (cur === 2 ? 3 : 1);
            GameState.saveSoon();
            this.refreshTopLive();
        });
        this.speedBtn.node.setPosition(-82, 12, 0);

        this.soundBtn = makeRoundWoodButton(topHud, 44, '🔊', 16, () => this.toggleSound());
        this.soundBtn.node.setPosition(-30, 12, 0);

        this.bgmBtn = makeRoundWoodButton(topHud, 44, '🎵', 16, () => this.toggleBgm());
        this.bgmBtn.node.setPosition(22, 12, 0);

        const menuBtn = makeRoundWoodButton(topHud, 44, '☰', 18, () => {
            AudioManager.playClick();
            this.showMenuModal();
        });
        menuBtn.node.setPosition(74, 12, 0);

        // 3. Upper-Left Leafy Branch + Hanging Wooden Map Signboards
        const mapSignRoot = makeNode('MapSignboards', 186, 166, root);
        mapSignRoot.setPosition(-274, topY - 180, 0);
        const branch = makeNode('BranchHanger', 186, 46, mapSignRoot);
        branch.setPosition(10, 72, 0);
        applyPanelSprite(branch, UIArt.BRANCH_HANGER, false);

        const ropeG = makeNode('Ropes', 4, 126, mapSignRoot);
        drawBox(ropeG, 4, 126, '#6E4728', '#462A15', 2, 0.8);
        ropeG.setPosition(-42, 4, 0);
        const ropeG2 = makeNode('Ropes2', 4, 126, mapSignRoot);
        drawBox(ropeG2, 4, 126, '#6E4728', '#462A15', 2, 0.8);
        ropeG2.setPosition(42, 4, 0);

        GameData.MAPS.forEach((mp, idx) => {
            const signNode = makeNode(`MapSign_${mp.id}`, 142, 38, mapSignRoot);
            signNode.setPosition(0, 40 - idx * 44, 0);
            const sp = signNode.addComponent(Sprite);
            sp.sizeMode = Sprite.SizeMode.CUSTOM;
            sp.type = Sprite.Type.SLICED;
            const lbl = makeLabel(signNode, mp.n, 14, '#FFFDF7', 128, 26, HorizontalTextAlignment.CENTER, false, '#462A15', 1.6);
            lbl.node.setPosition(0, 1, 0);

            const btn = signNode.addComponent(Button);
            btn.transition = Button.Transition.SCALE;
            btn.zoomScale = 0.94;
            signNode.on(Button.EventType.CLICK, () => {
                AudioManager.playClick();
                GameState.setActiveRegion(mp.id as 'dryland' | 'town' | 'chengnan');
            });

            const setActiveState = (active: boolean, unlocked: boolean) => {
                loadSprite(sp, active ? UIArt.WOOD_PLAQUE : UIArt.HUD_CAPSULE, true);
                sp.color = unlocked ? new Color(255, 255, 255, 255) : hexColor('#B8AE9E', 220);
                lbl.color = hexColor(active ? '#FFFDF7' : (unlocked ? '#FBEFD8' : '#D4C8B4'));
            };
            this.mapBtns.set(mp.id, { node: signNode, sprite: sp, label: lbl, setActiveState });
        });

        // 4. Bottom Controls Layout (Sculpted Wood Dock + Twig Seed Tray & Staggered 3 Orbs)
        const navH = 104;
        const navY = botY + navH / 2;
        const controlsY = navY + navH / 2 + 64;

        // Stage safe vertical bounds (guarantees zero overlap on 9:16, 9:19.5, and short 3:4 screens!)
        const stageTop = topY - 90;
        const stageBot = controlsY + 58;
        const stageW = 704;
        const stageH = Math.max(440, stageTop - stageBot);
        const stageCenterY = (stageTop + stageBot) / 2;

        const stageRoot = makeNode('StageRoot', stageW, stageH, root);
        stageRoot.setPosition(0, stageCenterY, 0);

        this.buildDrylandStage(stageRoot, stageW, stageH);
        this.townStageUI = new TownStageUI(stageRoot, stageW - 8, stageH - 8);
        this.buildChengnanStage(stageRoot, stageW, stageH);

        // Bottom Controls Row: Left Rope-Tied Twig Seed Tray + Right Staggered Triangle Orbs
        this.bottomControlsRow = makeNode('BottomControlsRow', 704, 132, root);
        this.bottomControlsRow.setPosition(0, controlsY, 0);

        this.hotbarPanel = makeNode('SeedTray', 474, 118, this.bottomControlsRow);
        this.hotbarPanel.setPosition(-116, -4, 0);
        applyPanelSprite(this.hotbarPanel, UIArt.SEED_TRAY, false);
        this.hotbarRow = makeNode('HotbarRow', 394, 86, this.hotbarPanel);
        this.hotbarRow.setPosition(0, -2, 0);
        const hl = this.hotbarRow.addComponent(Layout);
        hl.type = Layout.Type.HORIZONTAL;
        hl.spacingX = 2;
        hl.paddingLeft = 0;
        hl.resizeMode = Layout.ResizeMode.NONE;

        this.orbCluster = makeNode('OrbCluster', 228, 146, this.bottomControlsRow);
        this.orbCluster.setPosition(234, 6, 0);

        this.waterAllBtn = makeOrbButton(this.orbCluster, 86, UIArt.ORB_WATER, '', '#1B445E', () => this.onWaterAllPressed());
        this.waterAllBtn.node.setPosition(-14, 34, 0);

        this.fertAllBtn = makeOrbButton(this.orbCluster, 76, UIArt.ORB_FERT, '', '#244C1E', () => GameState.fertilizeAll());
        this.fertAllBtn.node.setPosition(-50, -26, 0);

        this.harvestAllBtn = makeOrbButton(this.orbCluster, 98, UIArt.ORB_HARVEST, '', '#6E3C0C', () => this.onHarvestAllPressed());
        this.harvestAllBtn.node.setPosition(48, -16, 0);

        // 5. Unified Carved Wood Bottom Dock + Slide-up Field-Journal Drawer
        const drawerH = Math.min(760, Math.round(visH * 0.62));
        this.panelCtrl = new PanelController(root, visW, visH, navY, drawerH);

        // 6. FX Layer (Particles, Flying Coins, Speech Bubbles)
        this.fxLayer = new FXLayer(root, visW, visH);

        // 7. Banner & Toast Layer
        this.bannerNode = makeNode('Banner', 600, 78, root);
        this.bannerNode.setPosition(0, topY - 122, 0);
        applyPanelSprite(this.bannerNode, UIArt.PANEL_WOOD, true);
        this.bannerTitleLbl = makeLabel(this.bannerNode, '', 18, UITheme.COL_WOOD_DARK, 540, 26, HorizontalTextAlignment.CENTER);
        this.bannerTitleLbl.node.setPosition(0, 14, 0);
        this.bannerSubLbl = makeLabel(this.bannerNode, '', 13, UITheme.COL_INKS, 540, 24, HorizontalTextAlignment.CENTER);
        this.bannerSubLbl.node.setPosition(0, -14, 0);
        this.bannerNode.active = false;

        this.toastLayer = makeNode('ToastLayer', 580, 220, root);
        this.toastLayer.setPosition(0, topY - 220, 0);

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

        // Generous Ghibli sky, clouds, terraced hills & pavilion breathing room (~30% of stage height)
        const skyBreathing = Math.min(278, Math.max(106, Math.floor(h * 0.30)));
        const blockRowH = 40;
        const strollerH = 48;
        const gapX = 8;
        const gapY = 6;

        // Compact Centered Wooden 1区~6区 Tabs
        const pegW = 84;
        const pegGap = 8;
        const totalPegW = GameData.BLOCK_COUNT * pegW + (GameData.BLOCK_COUNT - 1) * pegGap;
        const pegStartX = -totalPegW / 2 + pegW / 2;
        const pegY = h / 2 - skyBreathing - blockRowH / 2;

        for (let bi = 0; bi < GameData.BLOCK_COUNT; bi++) {
            const tabNode = makeNode(`BlockTab_${bi + 1}`, pegW, 40, this.drylandStage);
            tabNode.setPosition(pegStartX + bi * (pegW + pegGap), pegY, 0);
            const sp = tabNode.addComponent(Sprite);
            sp.sizeMode = Sprite.SizeMode.CUSTOM;
            sp.type = Sprite.Type.SLICED;
            const lbl = makeLabel(tabNode, `${bi + 1}区`, 15, UITheme.COL_WOOD_DARK, pegW - 10, 26, HorizontalTextAlignment.CENTER);
            lbl.node.setPosition(0, 1, 0);
            const btn = tabNode.addComponent(Button);
            btn.transition = Button.Transition.SCALE;
            btn.zoomScale = 0.94;
            tabNode.on(Button.EventType.CLICK, () => {
                AudioManager.playClick();
                if (!GameState.S.blocks[bi].unlocked) {
                    GameState.unlockBlock(bi);
                } else {
                    GameState.setActiveBlock(bi);
                }
            });
            const setActiveState = (active: boolean, unlocked: boolean) => {
                loadSprite(sp, active ? UIArt.TAB_BLOCK_ACTIVE : UIArt.TAB_BLOCK_WOOD, true);
                sp.color = unlocked || active ? new Color(255, 255, 255, 255) : hexColor('#D9CEBC', 235);
                lbl.color = hexColor(active ? '#5A3212' : '#FFFDF5');
            };
            this.blockTabs.push({ node: tabNode, sprite: sp, label: lbl, setActiveState });
        }

        // 3 cols x 4 rows 3/4 perspective wooden raised beds
        const plotW = 216;
        const availH = Math.max(260, h - skyBreathing - blockRowH - strollerH - 18);
        const plotH = Math.min(136, Math.max(62, Math.floor((availH - gapY * 3) / 4)));
        const gridTopY = pegY - blockRowH / 2 - 8 - plotH / 2;

        for (let i = 0; i < GameData.PLOTS_PER_BLOCK; i++) {
            const col = i % 3;
            const row = Math.floor(i / 3);
            const x = -(plotW + gapX) + col * (plotW + gapX);
            const y = gridTopY - row * (plotH + gapY);
            const card = new PlotCard(this.drylandStage, i, 'dryland', plotW, plotH);
            card.root.setPosition(x, y, 0);
            this.dryPlotCards.push(card);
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
        const topPad = Math.min(140, Math.max(64, Math.floor(h * 0.14)));
        const hdrPill = makeNode('ChengnanHdr', 490, 34, this.chengnanStage);
        hdrPill.setPosition(64, h / 2 - topPad + 16, 0);
        applyPanelSprite(hdrPill, UIArt.HUD_CAPSULE, true);
        makeLabel(hdrPill, '城南荒田 · 36 块水田（天然润泽免浇水）', 13, '#FFFDF7', 460, 24, HorizontalTextAlignment.CENTER, false, '#462A15', 1.4);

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
        this.dayWeatherLbl.string = `第${GameState.S.day}天 · ${wdef.icon}`;
        this.speedBtn.label.string = `${GameState.S.settings.speed}×`;
        this.soundBtn.label.string = GameState.S.settings.sound ? '🔊' : '🔇';
        this.bgmBtn.label.string = AudioManager.bgmEnabled ? '🎵' : '🔕';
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
        this.valleyBg.setRegionAndWeather(reg, GameState.S.weather);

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
                tab.label.string = `${bi + 1}区🔒`;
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
            const card = makeButton(this.strollerRow, 118, 46, `${b.n} 轻戳`, 'ghost', 12, () => GameState.petBeast(b.id));
            const ic = makeNode('Ic', 26, 26, card.node);
            ic.setPosition(-38, 0, 0);
            loadSprite(ic.addComponent(Sprite), GameData.beastIconRes(b.id));
            card.label.node.setPosition(14, 0, 0);
            this.strollerNodes.set(b.id, card.node);
        }

        const visitors = GameState.getActiveHomeVisitors();
        for (const hid of visitors) {
            const name = hid === 'chen_qianqian' ? '陈芊芊' : '青禾';
            const card = makeButton(this.strollerRow, 118, 46, `${name} 叙话`, 'leaf', 12, () => {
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
            const card = makeButton(this.chengnanBeastRow, 140, 40, `${b.n} · 轻戳`, 'water', 13, () => GameState.petBeast(b.id));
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
            this.waterAllBtn.node.setPosition(-18, 34, 0);
            this.fertAllBtn.node.setPosition(-54, -26, 0);
            this.harvestAllBtn.node.setPosition(48, -16, 0);
        } else if (showWater) {
            this.waterAllBtn.node.setPosition(-22, 26, 0);
            this.harvestAllBtn.node.setPosition(48, -16, 0);
        } else {
            this.harvestAllBtn.node.setPosition(38, -12, 0);
        }

        const crops = GameData.getCropsByTerrain(reg === 'chengnan' ? 'water' : 'dryland');
        const selKey: 'sel' | 'sel_water' = reg === 'chengnan' ? 'sel_water' : 'sel';
        const curSel = GameState.S[selKey];
        const slotW = reg === 'chengnan' ? 96 : 64;

        crops.forEach((c) => {
            const unlk = GameState.S.level >= c.unlock;
            const cnt = GameState.S.seeds[c.id] || 0;
            const isSel = c.id === curSel && unlk;

            const item = makeNode(`Seed_${c.id}`, slotW, 68, this.hotbarRow);

            const circle = makeNode('Circle', 44, 44, item);
            circle.setPosition(0, 8, 0);
            applyPanelSprite(circle, UIArt.ICON_SLOT, false, isSel ? '#FFE6A8' : (unlk ? '#FFFFFF' : '#CFC6B8'));

            const ic = makeNode('Ic', 30, 30, circle);
            const sp = ic.addComponent(Sprite);
            loadSprite(sp, GameData.cropIconRes(c.id, 2), false);
            if (!unlk) sp.color = hexColor('#8F877A', 170);

            if (isSel) {
                const ring = makeNode('SelRing', 48, 48, item);
                ring.setPosition(0, 8, 0);
                drawBox(ring, 48, 48, '#00000000', UITheme.COL_PERSIM, 24, 2.5);
            }

            const cntBadge = makeNode('Cnt', 32, 16, item);
            cntBadge.setPosition(16, -6, 0);
            drawBox(cntBadge, 32, 16, isSel ? UITheme.COL_PERSIM : '#5A3A1E', '#FFF8E2', 7, 1);
            makeLabel(cntBadge, unlk ? `×${cnt}` : `L${c.unlock}`, 10, '#FFFDF7', 30, 14, HorizontalTextAlignment.CENTER);

            makeLabel(item, c.n, 11, isSel ? UITheme.COL_PERSIM_DARK : UITheme.COL_WOOD_DARK, slotW - 2, 16, HorizontalTextAlignment.CENTER).node.setPosition(0, -24, 0);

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
        if (this.toastLayer.children.length >= 4) {
            const oldest = this.toastLayer.children[0];
            oldest.removeFromParent();
            if (oldest.isValid) oldest.destroy();
        }
        const bgHex = kind === 'ok' ? '#498A45' : (kind === 'warn' ? '#C4772C' : (kind === 'bad' ? '#B84032' : '#5E3B1E'));
        const tNode = makeNode('Toast', 560, 38, this.toastLayer);
        const idx = this.toastLayer.children.length - 1;
        tNode.setPosition(0, -idx * 44, 0);
        drawBox(tNode, 560, 38, bgHex, '#FFF4DC', 14, 1.5);
        makeLabel(tNode, msg, 14, '#FFFFFF', 530, 30, HorizontalTextAlignment.CENTER);
        const op = tNode.addComponent(UIOpacity);
        op.opacity = 255;
        tween(op).delay(2.0).to(0.45, { opacity: 0 }).call(() => { if (tNode.isValid) tNode.destroy(); }).start();
    }

    private showBanner(title: string, sub: string): void {
        if (this.bannerNode.active && this.bannerTimer > 0) {
            this.bannerQueue.push({ title, sub });
            return;
        }
        this.bannerTitleLbl.string = title;
        this.bannerSubLbl.string = sub;
        this.bannerNode.active = true;
        this.bannerTimer = 4.0;
    }

    private showFloater(hint: string, text: string, kind: string): void {
        const pos = this.resolveWorldPos(hint);
        const fn = makeNode('Floater', 200, 32, this.node);
        fn.setWorldPosition(pos);
        const col = kind === 'crit' ? '#D97706' : (kind === 'water' ? '#0284C7' : '#2E7D32');
        makeLabel(fn, text, 16, col, 200, 28, HorizontalTextAlignment.CENTER, false, '#FFFDF7', 1.5);
        const op = fn.addComponent(UIOpacity);
        tween(fn).by(0.85, { position: new Vec3(0, 46, 0) }).start();
        tween(op).delay(0.35).to(0.5, { opacity: 0 }).call(() => { if (fn.isValid) fn.destroy(); }).start();
    }

    private openModal(w: number, h: number, dismissible = true): Node {
        this.modalDismissible = dismissible;
        Tween.stopAllByTarget(this.modalCard);
        destroyChildren(this.modalCard);
        this.modalCard.getComponent(UITransform)!.setContentSize(w, h);
        applyPanelSprite(this.modalCard, UIArt.PANEL_WOOD, true);
        this.modalLayer.active = true;
        this.modalCard.setScale(new Vec3(0.92, 0.92, 1));
        tween(this.modalCard).to(0.14, { scale: new Vec3(1, 1, 1) }, { easing: 'backOut' }).start();
        return this.modalCard;
    }

    private closeModal(): void {
        this.modalLayer.active = false;
        destroyChildren(this.modalCard);
    }

    private showWelcomeModal(): void {
        const card = this.openModal(620, 440, false);
        const plaque = makeNode('Plaque', 320, 50, card);
        plaque.setPosition(0, 206, 0);
        applyPanelSprite(plaque, UIArt.WOOD_PLAQUE, true);
        makeLabel(plaque, '欢迎来到 · 山海喵谷', 20, '#FFFDF7', 300, 32, HorizontalTextAlignment.CENTER, false, '#6E3C0C', 1.8);

        const body = '在这座温暖治愈的山海小谷里：\n• 开垦灵田、种植山海灵草，随晴阴雨天照料田地\n• 建造工坊炼丹酿造，收益翻倍\n• 领养腓腓、当康、耳鼠、毕方、九尾狐等山海异兽\n• Lv.6 解锁灵谷镇，结识陈芊芊与青禾，Lv.7 解锁城南 36 块水田！';
        makeLabel(card, body, 16, UITheme.COL_INK, 520, 200, HorizontalTextAlignment.LEFT, true).node.setPosition(0, 24, 0);
        makeButton(card, 244, 50, '踏入山海喵谷', 'prime', 17, () => {
            AudioManager.playClick();
            GameState.S.seenWelcome = true;
            GameState.saveSoon();
            this.closeModal();
            GameState.triggerPrologueIfNeeded();
        }).node.setPosition(0, -148, 0);
    }

    private showMenuModal(): void {
        const card = this.openModal(520, 420, true);
        const plaque = makeNode('Plaque', 220, 48, card);
        plaque.setPosition(0, 196, 0);
        applyPanelSprite(plaque, UIArt.WOOD_PLAQUE, true);
        makeLabel(plaque, '山海菜单', 20, '#FFFDF7', 200, 30, HorizontalTextAlignment.CENTER, false, '#6E3C0C', 1.8);

        makeButton(card, 340, 46, '🎁 兑换码（测试补币）', 'prime', 15, () => this.showRedeemModal()).node.setPosition(0, 96, 0);
        makeButton(card, 340, 46, '📖 玩法指南与快捷键', 'ghost', 15, () => this.showGuideModal()).node.setPosition(0, 34, 0);
        makeButton(card, 340, 46, '💾 立即保存进度', 'leaf', 15, () => {
            GameState.saveGame();
            GameState.emit('toast_requested', '进度已保存', 'ok');
            this.closeModal();
        }).node.setPosition(0, -28, 0);
        makeButton(card, 340, 46, '🔄 重置山谷存档', 'danger', 15, () => this.showConfirmRestartModal()).node.setPosition(0, -90, 0);
        makeButton(card, 180, 40, '关闭', 'ghost', 14, () => this.closeModal()).node.setPosition(0, -156, 0);
    }

    private showRedeemModal(): void {
        const card = this.openModal(560, 350, true);
        makeLabel(card, '输入兑换码', 22, UITheme.COL_WOOD_DARK, 500, 32, HorizontalTextAlignment.CENTER).node.setPosition(0, 124, 0);
        makeLabel(card, '可用测试码：TESTGOLD (+1万) / MIAO666 (+1千) / VIP2026 (+2万)', 13, UITheme.COL_INKS, 500, 26, HorizontalTextAlignment.CENTER).node.setPosition(0, 82, 0);

        const ebBg = makeNode('EditBg', 400, 44, card);
        ebBg.setPosition(0, 24, 0);
        applyPanelSprite(ebBg, UIArt.CARD_PARCHMENT, true);
        const textLbl = makeLabel(ebBg, '', 16, UITheme.COL_INK, 376, 36, HorizontalTextAlignment.LEFT);
        const phLbl = makeLabel(ebBg, '请输入兑换码（如 TESTGOLD）', 15, UITheme.COL_INKS, 376, 36, HorizontalTextAlignment.LEFT);
        const eb = ebBg.addComponent(EditBox);
        eb.textLabel = textLbl;
        eb.placeholderLabel = phLbl;
        eb.placeholder = '请输入兑换码（如 TESTGOLD）';
        eb.maxLength = 24;

        const msgLbl = makeLabel(card, '', 14, UITheme.COL_PERSIM_DARK, 480, 28, HorizontalTextAlignment.CENTER);
        msgLbl.node.setPosition(0, -28, 0);

        makeButton(card, 160, 44, '兑换', 'prime', 15, () => {
            const res = GameState.redeemCode(eb.string);
            msgLbl.string = res.msg;
        }).node.setPosition(-96, -96, 0);
        makeButton(card, 140, 44, '返回', 'ghost', 15, () => this.closeModal()).node.setPosition(96, -96, 0);
    }

    private showConfirmRestartModal(): void {
        const card = this.openModal(520, 270, true);
        makeLabel(card, '确定要重置山谷吗？', 20, UITheme.COL_BAD, 460, 32, HorizontalTextAlignment.CENTER).node.setPosition(0, 78, 0);
        makeLabel(card, '所有灵田、金币、工坊与剧情进度将清空重新开始。', 14, UITheme.COL_INK, 430, 52, HorizontalTextAlignment.CENTER, true).node.setPosition(0, 18, 0);
        makeButton(card, 150, 44, '确认重置', 'danger', 15, () => {
            GameState.resetGame();
            this.closeModal();
            this.refreshAll();
        }).node.setPosition(-96, -68, 0);
        makeButton(card, 150, 44, '取消', 'ghost', 15, () => this.closeModal()).node.setPosition(96, -68, 0);
    }

    private showGuideModal(): void {
        const card = this.openModal(620, 450, true);
        makeLabel(card, '玩法指南 & 快捷键', 20, UITheme.COL_WOOD_DARK, 540, 32, HorizontalTextAlignment.CENTER).node.setPosition(0, 174, 0);
        const guide =
            '【操作指南】\n' +
            '• 底部 5 个页签可展开「集市 / 工坊 / 灵兽 / 建设 / 目标」抽屉\n' +
            '• 旱地点击顺序：开垦 → 驱虫 → 播种 → 收获 → 浇水 → 施肥\n' +
            '• Lv.6 解锁灵谷镇（G土匠升级黑/红土、阶梯店铺、陈芊芊与青禾剧情）\n' +
            '• Lv.7 解锁城南荒田（36块水田，水系灵草联动灵谷镇隐藏店铺）\n\n' +
            '【桌面快捷键】\n' +
            '◀ / ▶ 切换地图 · 1~6 选种 · W 浇水 · F 施肥 · H 收获 · M 静音 · Esc 收起';
        makeLabel(card, guide, 14, UITheme.COL_INK, 530, 260, HorizontalTextAlignment.LEFT, true).node.setPosition(0, 12, 0);
        makeButton(card, 180, 44, '我知道了', 'prime', 15, () => this.closeModal()).node.setPosition(0, -164, 0);
    }

    private showGiftPickerModal(heroineId: string): void {
        const hdef = StoryData.getHeroine(heroineId);
        if (!hdef) return;
        const card = this.openModal(600, 490, true);
        makeLabel(card, `赠礼给 · ${hdef.name}`, 20, UITheme.COL_WOOD_DARK, 520, 32, HorizontalTextAlignment.CENTER).node.setPosition(0, 198, 0);

        const sv = makeScrollView(card, 536, 310, 8, 8);
        sv.root.setPosition(0, 8, 0);
        let any = false;
        for (const id of GameData.INV_ORDER) {
            const qty = GameState.S.inv[id] || 0;
            if (qty <= 0) continue;
            any = true;
            const row = makeNode('GiftRow', 512, 48, sv.content);
            applyPanelSprite(row, UIArt.CARD_PARCHMENT, true);
            makeLabel(row, `${GameState.ITEMS[id].n} ×${qty}`, 14, UITheme.COL_INK, 330, 28, HorizontalTextAlignment.LEFT).node.setPosition(-72, 0, 0);
            makeButton(row, 104, 34, '赠送', 'prime', 13, () => {
                this.closeModal();
                GameState.giftItemToHeroine(heroineId, id);
            }).node.setPosition(186, 0, 0);
        }
        if (!any) {
            makeLabel(sv.content, '仓库里还没有可赠送的灵草或丹炉成品哦～', 14, UITheme.COL_INKS, 480, 48, HorizontalTextAlignment.CENTER);
        }
        makeButton(card, 170, 44, '先不送了', 'ghost', 14, () => this.closeModal()).node.setPosition(0, -186, 0);
    }

    private showWinModal(): void {
        const card = this.openModal(600, 370, true);
        makeLabel(card, '🎉 恭喜达成「山海谷主」！', 22, UITheme.COL_WOOD_DARK, 520, 36, HorizontalTextAlignment.CENTER).node.setPosition(0, 124, 0);
        const msg = `累计经营收入：${GameData.fmtNum(GameState.S.stats.earned)} 金币\n灵谷镇 G土匠已为你解锁「灵蕴红土」最高阶地脉升级，继续经营山海喵谷吧！`;
        makeLabel(card, msg, 15, UITheme.COL_INK, 500, 120, HorizontalTextAlignment.CENTER, true).node.setPosition(0, 14, 0);
        makeButton(card, 200, 46, '继续经营山谷', 'prime', 16, () => this.closeModal()).node.setPosition(0, -118, 0);
    }
}
