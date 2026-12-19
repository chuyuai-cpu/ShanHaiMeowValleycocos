import { Button, Color, HorizontalTextAlignment, Label, Layout, Node, ScrollView, Sprite, Tween, tween, UIOpacity, Vec3 } from 'cc';
import { AudioManager } from '../core/AudioManager';
import { GameState } from '../core/GameState';
import { GameData } from '../data/GameData';
import {
    addBlocker,
    applyPanelSprite,
    destroyChildren,
    drawBox,
    loadSprite,
    makeLabel,
    makeNode,
    makeProgressBar,
    makeRoundWoodButton,
    makeScrollView,
    UIArt,
    UITheme,
} from './UIHelper';

interface DockTabItem {
    node: Node;
    activeBg: Node;
    iconNode: Node;
    label: Label;
    dot: Node;
}

type TownBtnVariant = 'wood' | 'gold' | 'water' | 'muted';

export class PanelController {
    readonly navRoot: Node;
    readonly drawerRoot: Node;
    private drawerCard: Node;
    private drawerTitleLbl: Label;
    private tabItems: Map<string, DockTabItem> = new Map();
    private scrollView: ScrollView;
    private scrollContent: Node;
    private scrollHint: Node;
    private scrollHintLbl: Label;
    private scrollHintOp: UIOpacity;
    private hintVisible = false;
    private liveUpdaters: Array<() => void> = [];
    private lastTab = '';
    private _open = false;

    constructor(parent: Node, visW: number, visH: number, navY: number, drawerH = 740) {
        const navW = 720;
        const navH = 117; // exact 675:110 ratio matching dock_wood_base_v2.png
        this.navRoot = makeNode('BottomNav', navW, navH, parent);
        this.navRoot.setPosition(0, navY, 0);
        const dockSp = applyPanelSprite(this.navRoot, UIArt.DOCK_WOOD_BASE_V2, false);
        dockSp.trim = false;

        // Option B: Blank 5-slot dark wood dock + dynamic golden active tile + 5 independent icon & label layers
        const slotXs = [-266.7, -133.9, -1.1, 132.3, 266.7];
        const tabIcons: Record<string, string> = {
            market: UIArt.DOCK_ICON_MARKET,
            work: UIArt.DOCK_ICON_CRAFT,
            beast: UIArt.DOCK_ICON_BEAST,
            build: UIArt.DOCK_ICON_BUILD,
            quest: UIArt.DOCK_ICON_QUEST,
        };
        const slotW = 133;
        const slotH = 94;
        GameData.TABS.forEach((t, idx) => {
            const tabNode = makeNode(`Tab_${t.id}`, slotW, navH, this.navRoot);
            tabNode.setPosition(slotXs[idx] ?? (-266.7 + idx * 133.3), 0, 0);

            // Golden lit wooden tile shown only when this tab is active
            const activeBg = makeNode('ActiveTile', slotW, slotH, tabNode);
            activeBg.setPosition(0, -12, 0);
            const activeSp = applyPanelSprite(activeBg, UIArt.DOCK_SLOT_ACTIVE_V2, false);
            activeSp.trim = false;
            activeBg.active = false;

            // Independent hand-drawn tab icon (lifts slightly when active)
            const iconNode = makeNode('Icon', 81, 60, tabNode);
            iconNode.setPosition(0, 3, 0);
            const iconSp = applyPanelSprite(iconNode, tabIcons[t.id] || UIArt.DOCK_ICON_MARKET, false);
            iconSp.trim = false;

            // Crisp tab title
            const label = makeLabel(
                tabNode,
                t.n,
                19,
                '#FFF4D8',
                110,
                26,
                HorizontalTextAlignment.CENTER,
                false,
                '#47220B',
                1.8
            );
            label.overflow = Label.Overflow.NONE;
            label.node.setPosition(0, -37, 0);

            const dot = makeNode('Dot', 14, 14, tabNode);
            dot.setPosition(40, 22, 0);
            drawBox(dot, 14, 14, '#E04B3A', '#FFF8E2', 7, 1.8);
            dot.active = false;

            const btn = tabNode.addComponent(Button);
            btn.transition = Button.Transition.SCALE;
            btn.zoomScale = 0.94;
            tabNode.on(Button.EventType.CLICK, () => {
                AudioManager.playClick();
                if (this._open && GameState.S.tab === t.id) {
                    this.close();
                } else {
                    GameState.S.tab = t.id;
                    GameState.S.newTab[t.id] = false;
                    GameState.saveSoon();
                    this.open();
                }
            });

            this.tabItems.set(t.id, { node: tabNode, activeBg, iconNode, label, dot });
        });

        // Bottom Drawer Overlay (created before BottomNav z-order so BottomNav glows clearly above dimmer)
        this.drawerRoot = makeNode('DrawerOverlay', visW, visH, parent);
        this.drawerRoot.setSiblingIndex(this.navRoot.getSiblingIndex());
        const dim = makeNode('Dimmer', visW, visH, this.drawerRoot);
        addBlocker(dim);
        drawBox(dim, visW, visH, '#26170A78', '#00000000', 0, 0);
        const dimBtn = dim.addComponent(Button);
        dimBtn.transition = Button.Transition.NONE;
        dim.on(Button.EventType.CLICK, () => this.close());

        const dw = 696;
        this.drawerCard = makeNode('DrawerCard', dw, drawerH, this.drawerRoot);
        this.drawerCard.setPosition(0, navY + navH / 2 + drawerH / 2 + 2, 0);
        addBlocker(this.drawerCard);

        // Inner torn-edge parchment sheet with botanical corners (drawn behind ScrollView)
        const parchNode = makeNode('DrawerParchmentBg', dw - 54, drawerH - 110, this.drawerCard);
        parchNode.setPosition(0, -18, 0);
        const pSp = applyPanelSprite(parchNode, UIArt.DRAWER_PARCHMENT_BG_V2, false);
        pSp.trim = false;

        // Scrollable content sits directly inside the parchment sheet with crisp left/right breathing margin
        const svScale = 0.9;
        const sv = makeScrollView(this.drawerCard, dw - 62, Math.round((drawerH - 144) / svScale), 10, 8);
        sv.root.setScale(new Vec3(svScale, svScale, 1));
        sv.root.setPosition(0, -24, 0);
        this.scrollView = sv.scroll;
        this.scrollContent = sv.content;

        // Outer vine+brass carved wooden frame overlay (drawn ABOVE parchment & scroll edges!)
        const frameOverlay = makeNode('DrawerWoodFrame', dw, drawerH, this.drawerCard);
        const fSp = applyPanelSprite(frameOverlay, UIArt.DRAWER_WOOD_FRAME_V2, false);
        fSp.trim = false;

        // Dynamic live title centered inside the carved wooden plaque (keeping sleeping cat on right)
        // Plaque center in 675x854 image: x=194, y=49 => Cocos local offset
        const sx = dw / 675;
        const sy = drawerH / 854;
        this.drawerTitleLbl = makeLabel(
            this.drawerCard,
            '山海 · 集市',
            22,
            '#FFF6DE',
            188,
            34,
            HorizontalTextAlignment.CENTER,
            false,
            '#4A2B12',
            1.8
        );
        this.drawerTitleLbl.overflow = Label.Overflow.NONE;
        this.drawerTitleLbl.node.setPosition((192 - 337.5) * sx, (427 - 49) * sy, 0);

        // Invisible clickable hit area aligned directly over the hand-drawn wooden × button (624, 62)
        const closeHit = makeNode('CloseHit', 66, 66, this.drawerCard);
        closeHit.setPosition((624 - 337.5) * sx, (427 - 62) * sy, 0);
        const cBtn = closeHit.addComponent(Button);
        cBtn.transition = Button.Transition.SCALE;
        cBtn.zoomScale = 0.92;
        closeHit.on(Button.EventType.CLICK, () => {
            AudioManager.playClick();
            this.close();
        });

        // Unified floating scroll-down guide pill matching 灵谷镇 visual & interaction
        const hintBaseY = -drawerH / 2 + 42;
        this.scrollHint = makeNode('PanelScrollHint', 268, 36, this.drawerCard);
        this.scrollHint.setPosition(0, hintBaseY, 0);
        drawBox(this.scrollHint, 268, 36, '#4A2C14EE', '#E8C27A', 18, 1.6, 1);
        this.scrollHintLbl = makeLabel(this.scrollHint, '下滑查看更多内容 ⌄', 16, '#FFF8E6', 250, 28, HorizontalTextAlignment.CENTER);
        this.scrollHintLbl.overflow = Label.Overflow.NONE;
        this.scrollHintOp = this.scrollHint.addComponent(UIOpacity);
        this.scrollHintOp.opacity = 0;
        this.scrollHint.active = false;

        tween(this.scrollHint)
            .to(0.75, { position: new Vec3(0, hintBaseY + 5, 0) }, { easing: 'sineInOut' })
            .to(0.75, { position: new Vec3(0, hintBaseY, 0) }, { easing: 'sineInOut' })
            .union()
            .repeatForever()
            .start();

        const hBtn = this.scrollHint.addComponent(Button);
        hBtn.transition = Button.Transition.SCALE;
        hBtn.zoomScale = 0.94;
        this.scrollHint.on(Button.EventType.CLICK, () => {
            AudioManager.playClick();
            const maxOff = this.scrollView.getMaxScrollOffset();
            this.scrollView.scrollToOffset({ x: 0, y: Math.min(maxOff.y, 400) } as never, 0.35, true);
        });

        sv.root.on(ScrollView.EventType.SCROLLING, () => {
            this.syncScrollHintVisibility();
        });

        this.drawerRoot.active = false;
    }

    get isOpen(): boolean {
        return this._open;
    }

    open(): void {
        this._open = true;
        this.drawerRoot.active = true;
        Tween.stopAllByTarget(this.drawerCard);
        this.drawerCard.setScale(new Vec3(1, 0.94, 1));
        tween(this.drawerCard).to(0.14, { scale: new Vec3(1, 1, 1) }, { easing: 'quadOut' }).start();
        this.rebuild();
    }

    close(): void {
        this._open = false;
        this.drawerRoot.active = false;
        this.refreshNavStyles();
    }

    private syncScrollHintVisibility(immediate = false): void {
        if (!this._open) return;
        const maxY = Math.max(0, this.scrollView.getMaxScrollOffset().y);
        const curY = this.scrollView.getScrollOffset().y;
        const canScroll = maxY > 36;
        const shouldShow = canScroll && curY < maxY * 0.42;
        if (shouldShow === this.hintVisible && !immediate) return;
        this.hintVisible = shouldShow;
        if (immediate) {
            this.scrollHint.active = shouldShow;
            this.scrollHintOp.opacity = shouldShow ? 240 : 0;
            return;
        }
        if (shouldShow) this.scrollHint.active = true;
        Tween.stopAllByTarget(this.scrollHintOp);
        tween(this.scrollHintOp)
            .to(0.22, { opacity: shouldShow ? 240 : 0 })
            .call(() => {
                if (!this.hintVisible) this.scrollHint.active = false;
            })
            .start();
    }

    private refreshNavStyles(): void {
        if (!GameState.S) return;
        const curTab = GameState.S.tab || 'market';
        for (const t of GameData.TABS) {
            const item = this.tabItems.get(t.id);
            if (!item) continue;
            const isSel = this._open && t.id === curTab;
            item.activeBg.active = isSel;
            item.iconNode.setPosition(0, isSel ? 6 : 3, 0);
            item.iconNode.setScale(isSel ? 1.05 : 1.0, isSel ? 1.05 : 1.0, 1);
            item.label.color = new Color().fromHEX(isSel ? '#FFFDF2' : '#F3DFC0');
            item.dot.active = !!GameState.S.newTab[t.id];
        }
    }

    /** Hand-drawn torn-edge parchment card matching 02_market_drawer_layer_3.png. */
    private makeCard(w: number, h: number, locked = false): Node {
        const card = makeNode('Card', w, h, this.scrollContent);
        const sp = applyPanelSprite(card, UIArt.DRAWER_CARD_SLOT_V2, true, locked ? '#DDD0BA' : '#FFFFFF');
        sp.trim = false;
        return card;
    }

    /** Glossy hand-drawn pill/bar buttons matching 02_market_drawer_layer_4.png. */
    private makeTownBtn(
        parent: Node,
        w: number,
        h: number,
        text: string,
        variant: TownBtnVariant,
        fontSize: number,
        onClick: () => void,
        disabled = false
    ): { node: Node; label: Label; setVariant: (v: TownBtnVariant, isDisabled?: boolean) => void } {
        const node = makeNode('TownBtn', w, h, parent);
        const palettes: Record<TownBtnVariant, { res?: string; fill?: string; border?: string; txt: string; outline: string }> = {
            wood: { fill: '#7D512C', border: '#4A2B12', txt: '#FFFDF7', outline: '#3B200B' },
            gold: { res: w >= 240 ? UIArt.BTN_BAR_GOLD_V2 : UIArt.BTN_PILL_GREEN_V2, txt: '#FFFDF7', outline: w >= 240 ? '#6E3C0C' : '#254C1E' },
            water: { res: UIArt.BTN_PILL_BLUE_V2, txt: '#FFFDF7', outline: '#1B445E' },
            muted: { fill: '#B8A893', border: '#7D6D58', txt: '#4B3A2A', outline: '' },
        };

        const lbl = makeLabel(
            node,
            text,
            fontSize,
            palettes[variant].txt,
            w - 10,
            h - 2,
            HorizontalTextAlignment.CENTER,
            false,
            palettes[variant].outline || undefined,
            1.5
        );
        lbl.node.setPosition(0, 1, 0);

        const setVariant = (v: TownBtnVariant, isDisabled = false) => {
            const p = palettes[isDisabled ? 'muted' : v];
            if (p.res) {
                const sp = applyPanelSprite(node, p.res, true, '#FFFFFF');
                sp.trim = false;
            } else {
                const sp = node.getComponent(Sprite);
                if (sp) sp.enabled = false;
                drawBox(node, w, h, p.fill || '#7D512C', p.border || '#4A2B12', Math.min(10, Math.floor(h * 0.34)), 1.6, 1);
            }
            const clean = p.txt.replace('#', '');
            lbl.color.set(
                parseInt(clean.slice(0, 2), 16) || 0,
                parseInt(clean.slice(2, 4), 16) || 0,
                parseInt(clean.slice(4, 6), 16) || 0,
                255
            );
        };
        setVariant(variant, disabled);

        const btn = node.addComponent(Button);
        btn.transition = Button.Transition.SCALE;
        btn.zoomScale = 0.94;
        node.on(Button.EventType.CLICK, onClick);
        return { node, label: lbl, setVariant };
    }

    private makeIconSlot(parent: Node, x: number, y: number, size: number, iconRes: string): Node {
        const slot = makeNode('IconSlot', size, size, parent);
        slot.setPosition(x, y, 0);
        drawBox(slot, size, size, '#00000000', '#CBB088', Math.round(size / 2), 1.5);
        const ic = makeNode('Ic', Math.round(size * 0.72), Math.round(size * 0.72), slot);
        loadSprite(ic.addComponent(Sprite), iconRes, false);
        return slot;
    }

    /** Delicate olive-leaf vine section divider matching 02_market_drawer_layer_3.png. */
    private addSectionHeader(title: string, sub = ''): void {
        const row = makeNode('SecHdr', 612, 38, this.scrollContent);
        const vL = makeNode('VineL', 112, 30, row);
        vL.setPosition(-146, 0, 0);
        const spL = applyPanelSprite(vL, UIArt.DIVIDER_VINE_LEFT, false);
        spL.trim = false;

        const vR = makeNode('VineR', 112, 30, row);
        vR.setPosition(146, 0, 0);
        const spR = applyPanelSprite(vR, UIArt.DIVIDER_VINE_RIGHT, false);
        spR.trim = false;

        const lbl = makeLabel(row, title, 20, UITheme.COL_WOOD_DARK, 196, 30, HorizontalTextAlignment.CENTER, false, '#FAF1DF', 1.2);
        lbl.overflow = Label.Overflow.NONE;
        lbl.node.setPosition(0, 1, 0);

        if (sub) {
            const sl = makeLabel(row, sub, 14, '#7D5C3B', 136, 22, HorizontalTextAlignment.RIGHT);
            sl.node.setPosition(236, -1, 0);
        }
    }

    rebuild(): void {
        if (!GameState.S) return;
        GameState.panelDirty = false;
        this.refreshNavStyles();
        if (!this._open) return;

        const curTab = GameState.S.tab || 'market';
        const tdef = GameData.TABS.find((t) => t.id === curTab);
        this.drawerTitleLbl.string = tdef ? `山海 · ${tdef.n}` : '山海面板';

        const hintTexts: Record<string, string> = {
            market: '下滑查看更多货架与补给 ⌄',
            work: '下滑查看更多山谷工坊 ⌄',
            beast: '下滑查看更多山海灵兽 ⌄',
            build: '下滑查看更多扩建与协作 ⌄',
            quest: '下滑查看经营收益统计 ⌄',
        };
        this.scrollHintLbl.string = hintTexts[curTab] || '下滑查看更多内容 ⌄';

        const sameTab = this.lastTab === curTab;
        const prevOffset = sameTab ? this.scrollView.getScrollOffset() : null;
        this.lastTab = curTab;
        this.liveUpdaters = [];
        destroyChildren(this.scrollContent);

        if (curTab === 'market') this.buildMarket();
        else if (curTab === 'work') this.buildWork();
        else if (curTab === 'beast') this.buildBeast();
        else if (curTab === 'build') this.buildBuild();
        else if (curTab === 'quest') this.buildQuest();

        this.scrollContent.getComponent(Layout)?.updateLayout();
        if (prevOffset) {
            this.scrollView.scrollToOffset(prevOffset, 0, false);
        } else {
            this.scrollView.scrollToTop(0, false);
        }
        this.syncScrollHintVisibility(true);
    }

    updateLive(): void {
        if (!this._open) return;
        for (const fn of this.liveUpdaters) fn();
    }

    private buildMarket(): void {
        const cw = 632;
        this.addSectionHeader('种子货架', '点击购买种子');
        for (const c of GameData.CROPS) {
            if (c.terrain === 'water' && !GameState.isChengnanUnlocked()) continue;
            const unlk = GameState.S.level >= c.unlock;
            const card = this.makeCard(cw, 92, !unlk);

            this.makeIconSlot(card, -264, 0, 64, GameData.cropIconRes(c.id, 2));

            const haveSeed = GameState.S.seeds[c.id] || 0;
            const mod = GameState.S.mods[c.id] || 1.0;
            const tag = mod >= 1.35 ? ' 🔥热销' : '';
            const tLbl = makeLabel(card, `${c.n}${tag} (库存:${haveSeed})`, 18, UITheme.COL_WOOD_DARK, 330, 28, HorizontalTextAlignment.LEFT);
            tLbl.node.setPosition(-56, 18, 0);

            const infoText = unlk
                ? `成熟${GameData.fmtTime(c.grow)} · 售${GameState.priceOf(c.id)}金 · ${c.terrain === 'water' ? '水田' : '旱地'}`
                : `Lv.${c.unlock} 解锁 (${c.terrain === 'water' ? '城南水田' : '山谷旱地'})`;
            const sLbl = makeLabel(card, infoText, 16, '#6E4C2D', 346, 26, HorizontalTextAlignment.LEFT);
            sLbl.node.setPosition(-48, -14, 0);

            if (unlk) {
                const b1 = this.makeTownBtn(card, 114, 36, `${c.seed}金×1`, 'gold', 15, () => GameState.buySeed(c.id, 1));
                b1.node.setPosition(234, 18, 0);
                const b5 = this.makeTownBtn(card, 114, 36, '×5 批量', 'water', 15, () => GameState.buySeed(c.id, 5));
                b5.node.setPosition(234, -20, 0);
            }
        }

        this.addSectionHeader('农资补给', '灵肥与驱虫药水');
        const fertOk = GameState.S.level >= GameData.FERTILIZER_UNLOCK_LEVEL;
        const fertCard = this.makeCard(cw, 78, !fertOk);
        const fHave = GameState.S.supplies.fertilizer || 0;
        const fl1 = makeLabel(fertCard, `草木滋养灵肥 (库存:${fHave})`, 18, UITheme.COL_WOOD_DARK, 360, 28, HorizontalTextAlignment.LEFT);
        fl1.node.setPosition(-112, 15, 0);
        const fl2 = makeLabel(fertCard, fertOk ? '单株产量 +1' : `Lv.${GameData.FERTILIZER_UNLOCK_LEVEL} 解锁`, 16, '#6E4C2D', 360, 26, HorizontalTextAlignment.LEFT);
        fl2.node.setPosition(-112, -15, 0);
        if (fertOk) {
            const fb1 = this.makeTownBtn(fertCard, 96, 36, `${GameData.FERTILIZER_DEF.cost}金×1`, 'gold', 14, () => GameState.buyFertilizer(1));
            fb1.node.setPosition(166, 0, 0);
            const fb5 = this.makeTownBtn(fertCard, 74, 36, '×5', 'water', 15, () => GameState.buyFertilizer(5));
            fb5.node.setPosition(258, 0, 0);
        }

        for (const pid of GameData.PEST_ORDER) {
            const pdef = GameData.PEST_DEFS[pid];
            const pCard = this.makeCard(cw, 74, false);
            const pHave = GameState.S.supplies[pdef.potion] || 0;
            const pl1 = makeLabel(pCard, `${pdef.potionN} (库存:${pHave})`, 18, UITheme.COL_WOOD_DARK, 360, 28, HorizontalTextAlignment.LEFT);
            pl1.node.setPosition(-112, 15, 0);
            const pl2 = makeLabel(pCard, `专治「${pdef.n}」虫害`, 16, '#6E4C2D', 360, 26, HorizontalTextAlignment.LEFT);
            pl2.node.setPosition(-112, -15, 0);
            const pb1 = this.makeTownBtn(pCard, 96, 36, `${pdef.potionCost}金×1`, 'gold', 14, () => GameState.buyPotion(pid, 1));
            pb1.node.setPosition(166, 0, 0);
            const pb3 = this.makeTownBtn(pCard, 74, 36, '×3', 'water', 15, () => GameState.buyPotion(pid, 3));
            pb3.node.setPosition(258, 0, 0);
        }

        this.addSectionHeader('仓库直售', '每日行情浮动');
        const sellAllRow = makeNode('SellAllRow', cw, 48, this.scrollContent);
        this.makeTownBtn(sellAllRow, cw, 44, '💰 一键全部出售', 'gold', 16, () => GameState.sellEverything());

        let hasInv = false;
        for (const id of GameData.INV_ORDER) {
            const qty = GameState.S.inv[id] || 0;
            if (qty <= 0) continue;
            hasInv = true;
            const it = GameState.ITEMS[id];
            const price = GameState.priceOf(id);
            const card = this.makeCard(cw, 76, false);

            this.makeIconSlot(card, -264, 0, 52, GameData.itemIconRes(id));

            const l1 = makeLabel(card, `${it.n} ×${qty}`, 18, UITheme.COL_WOOD_DARK, 310, 28, HorizontalTextAlignment.LEFT);
            l1.node.setPosition(-70, 15, 0);
            const l2 = makeLabel(card, `单价 ${price}金`, 16, '#6E4C2D', 310, 26, HorizontalTextAlignment.LEFT);
            l2.node.setPosition(-70, -15, 0);

            const s1 = this.makeTownBtn(card, 86, 36, '卖1个', 'wood', 15, () => GameState.sellItem(id, false));
            s1.node.setPosition(162, 0, 0);
            const sAll = this.makeTownBtn(card, 86, 36, '全卖', 'gold', 15, () => GameState.sellItem(id, true));
            sAll.node.setPosition(254, 0, 0);
        }
        if (!hasInv) {
            makeLabel(this.scrollContent, '仓库空空，快去收获灵草或领取灵兽产物吧～', 16, '#8B6642', cw, 38, HorizontalTextAlignment.CENTER);
        }
    }

    private buildWork(): void {
        const cw = 632;
        this.addSectionHeader('山谷工坊', '深加工收益翻倍');
        for (const fdef of GameData.FACS) {
            const f = GameState.S.facs[fdef.id];
            const unlk = GameState.S.level >= fdef.unlock;
            const card = this.makeCard(cw, f.own ? 136 : 96, !unlk);

            const outMeta = GameState.ITEMS[fdef.out];
            const title = f.own ? `${fdef.n} Lv.${f.lv} → ${outMeta.n}` : `${fdef.n} → ${outMeta.n}`;
            const tLbl = makeLabel(card, title, 18, UITheme.COL_WOOD_DARK, 440, 28, HorizontalTextAlignment.LEFT);
            tLbl.node.setPosition(-86, f.own ? 44 : 22, 0);

            const inpStr = Object.keys(fdef.inp).map((k) => `${GameState.ITEMS[k].n}×${fdef.inp[k]}(有${GameState.S.inv[k] || 0})`).join(' + ');
            const dLbl = makeLabel(card, `原料：${inpStr}`, 16, '#6E4C2D', 588, 28, HorizontalTextAlignment.LEFT);
            dLbl.node.setPosition(0, f.own ? 16 : -6, 0);

            if (!f.own) {
                if (unlk) {
                    const bBtn = this.makeTownBtn(card, 168, 38, `建造 (${fdef.cost}金)`, 'gold', 15, () => GameState.buyFac(fdef.id));
                    bBtn.node.setPosition(214, -18, 0);
                } else {
                    const lLbl = makeLabel(card, `Lv.${fdef.unlock} 解锁`, 16, UITheme.COL_BAD, 148, 26, HorizontalTextAlignment.RIGHT);
                    lLbl.node.setPosition(220, -18, 0);
                }
                continue;
            }

            const bar = makeProgressBar(card, 450, 14, UITheme.COL_PERSIM, '#DFCFB4');
            bar.root.setPosition(-68, -10, 0);
            const progLbl = makeLabel(card, '', 15, UITheme.COL_WOOD_DARK, 120, 24, HorizontalTextAlignment.RIGHT);
            progLbl.node.setPosition(230, -10, 0);

            const updateFacLive = () => {
                const st = GameState.S.facs[fdef.id];
                if (st.busy) {
                    bar.setProgress(st.t / Math.max(0.1, st.need));
                    progLbl.string = GameData.fmtTime(st.need - st.t);
                } else {
                    bar.setProgress(0);
                    progLbl.string = '空闲';
                }
            };
            updateFacLive();
            this.liveUpdaters.push(updateFacLive);

            const startBtn = this.makeTownBtn(card, 156, 36, f.busy ? '炼制中...' : '开始加工', 'gold', 15, () => GameState.startFac(fdef.id), f.busy);
            startBtn.node.setPosition(-218, -42, 0);

            if (f.lv < 3) {
                const upCost = fdef.up[f.lv - 1];
                const upBtn = this.makeTownBtn(card, 172, 36, `升级 (${upCost}金)`, 'water', 15, () => GameState.upFac(fdef.id), f.busy);
                upBtn.node.setPosition(-38, -42, 0);
            } else {
                const autoBtn = this.makeTownBtn(card, 172, 36, f.auto ? '自动循环:开' : '自动循环:关', f.auto ? 'gold' : 'wood', 15, () => GameState.toggleFacAuto(fdef.id));
                autoBtn.node.setPosition(-38, -42, 0);
            }
        }
    }

    private buildBeast(): void {
        const cw = 632;
        const owned = GameState.beastsOwned();
        this.addSectionHeader('山海灵兽', `兽栏 ${owned}/${GameState.S.penSlots}`);
        const maxPen = 2 + GameData.PEN_COSTS.length;
        if (GameState.S.penSlots < maxPen) {
            const pCost = GameData.PEN_COSTS[GameState.S.penSlots - 2];
            if (typeof pCost === 'number') {
                const row = makeNode('PenRow', cw, 46, this.scrollContent);
                this.makeTownBtn(row, cw, 42, `扩建兽栏至 ${GameState.S.penSlots + 1} 格 (${pCost}金)`, 'water', 14, () => GameState.buyPen());
            }
        }

        for (const bdef of GameData.BEASTS) {
            const st = GameState.S.beasts[bdef.id];
            const unlk = GameState.S.level >= bdef.unlock;
            const card = this.makeCard(cw, 110, !unlk);

            this.makeIconSlot(card, -260, 6, 68, GameData.beastIconRes(bdef.id));

            const title = `${bdef.n} · ${bdef.tag}`;
            const tLbl = makeLabel(card, title, 18, UITheme.COL_WOOD_DARK, 460, 28, HorizontalTextAlignment.LEFT);
            tLbl.node.setPosition(14, 30, 0);

            const descLbl = makeLabel(card, `${bdef.pdesc}（每${Math.round(bdef.period)}秒产出）`, 16, '#6E4C2D', 476, 26, HorizontalTextAlignment.LEFT);
            descLbl.node.setPosition(24, 4, 0);

            if (st.own) {
                const bar = makeProgressBar(card, 300, 12, UITheme.COL_LEAF, '#DFCFB4');
                bar.root.setPosition(-54, -26, 0);
                const tLbl2 = makeLabel(card, '', 15, UITheme.COL_WOOD_DARK, 96, 24, HorizontalTextAlignment.RIGHT);
                tLbl2.node.setPosition(150, -26, 0);
                const upd = () => {
                    const cur = GameState.S.beasts[bdef.id];
                    bar.setProgress(cur.t / Math.max(1, bdef.period));
                    tLbl2.string = GameData.fmtTime(bdef.period - cur.t);
                };
                upd();
                this.liveUpdaters.push(upd);
                const petBtn = this.makeTownBtn(card, 96, 34, '摸摸头', 'wood', 15, () => GameState.petBeast(bdef.id));
                petBtn.node.setPosition(252, -26, 0);
            } else if (unlk) {
                const adBtn = this.makeTownBtn(card, 166, 36, `领养 (${bdef.cost}金)`, 'gold', 15, () => GameState.adoptBeast(bdef.id));
                adBtn.node.setPosition(214, -24, 0);
            } else {
                const lLbl = makeLabel(card, `Lv.${bdef.unlock} 解锁`, 16, UITheme.COL_BAD, 148, 26, HorizontalTextAlignment.RIGHT);
                lLbl.node.setPosition(222, -24, 0);
            }
        }
    }

    private buildBuild(): void {
        const cw = 632;
        this.addSectionHeader('农具升级', '提升浇水与收获效率');
        for (const k of ['shui', 'lian'] as const) {
            const tdef = GameData.TOOLS[k];
            const lv = GameState.S.tools[k];
            const card = this.makeCard(cw, 86, false);
            const l1 = makeLabel(card, `${tdef.n} Lv.${lv}`, 18, UITheme.COL_WOOD_DARK, 380, 28, HorizontalTextAlignment.LEFT);
            l1.node.setPosition(-112, 15, 0);
            const l2 = makeLabel(card, GameData.toolDesc(k, lv), 16, '#6E4C2D', 396, 26, HorizontalTextAlignment.LEFT);
            l2.node.setPosition(-102, -15, 0);
            if (lv < 3) {
                const cost = tdef.cost[lv - 1];
                const gate = tdef.gate[lv - 1];
                const can = GameState.S.level >= gate;
                const btn = this.makeTownBtn(card, 162, 38, can ? `升级 (${cost}金)` : `Lv.${gate}解锁`, can ? 'water' : 'muted', 15, () => GameState.upTool(k), !can);
                btn.node.setPosition(214, 0, 0);
            } else {
                const maxLbl = makeLabel(card, '已满级', 16, UITheme.COL_LEAF_DARK, 108, 26, HorizontalTextAlignment.RIGHT);
                maxLbl.node.setPosition(240, 0, 0);
            }
        }

        this.addSectionHeader('灵田大格扩建', '共 6 大格 × 12 块（两步勘探开垦）');
        for (let bi = 1; bi < GameData.BLOCK_COUNT; bi++) {
            const blk = GameState.S.blocks[bi];
            const cost = GameData.BLOCK_COSTS[bi];
            const card = this.makeCard(cw, 68, !blk.unlocked);
            const l1 = makeLabel(card, `第 ${bi + 1} 大格 (12块灵田)`, 17, UITheme.COL_WOOD_DARK, 356, 28, HorizontalTextAlignment.LEFT);
            l1.node.setPosition(-122, 0, 0);
            if (blk.unlocked) {
                const btn = this.makeTownBtn(
                    card,
                    130,
                    34,
                    GameState.S.active_block === bi ? '当前所在' : '切换过去',
                    GameState.S.active_block === bi ? 'muted' : 'wood',
                    15,
                    () => {
                        AudioManager.playClick();
                        GameState.setActiveBlock(bi);
                        this.close();
                    }
                );
                btn.node.setPosition(226, 0, 0);
            } else {
                const btn = this.makeTownBtn(card, 174, 36, `勘探开垦 (${GameData.fmtNum(cost)}金)`, 'gold', 14, () => {
                    AudioManager.playClick();
                    this.close();
                    GameState.emit('reclaim_preview_requested', 'block', bi);
                });
                btn.node.setPosition(212, 0, 0);
            }
        }

        this.addSectionHeader('伙伴自动化', '剧情相知后解锁');
        const autos: Array<{ key: 'harvest' | 'water' | 'pest'; name: string; unlocked: boolean }> = [
            { key: 'harvest', name: '陈芊芊 · 自动收割', unlocked: GameState.isAutoHarvestUnlocked() },
            { key: 'water', name: '青禾 · 自动浇水', unlocked: GameState.isAutoWaterUnlocked() },
            { key: 'pest', name: '双人协作 · 自动杀虫', unlocked: GameState.isAutoPestUnlocked() },
        ];
        for (const a of autos) {
            const on = !!GameState.S.auto[a.key];
            const card = this.makeCard(cw, 66, !a.unlocked);
            const l = makeLabel(card, a.name, 17, UITheme.COL_WOOD_DARK, 356, 28, HorizontalTextAlignment.LEFT);
            l.node.setPosition(-122, 0, 0);
            const btn = this.makeTownBtn(card, 130, 36, !a.unlocked ? '未解锁' : (on ? '已开启' : '已关闭'), !a.unlocked ? 'muted' : (on ? 'gold' : 'wood'), 15, () => GameState.toggleAuto(a.key), !a.unlocked);
            btn.node.setPosition(226, 0, 0);
        }
    }

    private buildQuest(): void {
        const cw = 632;
        const qi = GameState.S.qi;
        this.addSectionHeader('山海目标', `进度 ${qi}/${GameData.QUESTS.length}`);
        if (qi < GameData.QUESTS.length) {
            const q = GameData.QUESTS[qi];
            const cur = GameState.questProgress(q);
            const done = cur >= q.need;
            const card = this.makeCard(cw, 138, false);
            const tLbl = makeLabel(card, `当前目标：${q.t}`, 18, UITheme.COL_WOOD_DARK, 580, 28, HorizontalTextAlignment.LEFT);
            tLbl.node.setPosition(0, 44, 0);
            const dLbl = makeLabel(card, `${q.d} (${GameData.fmtNum(Math.min(cur, q.need))}/${GameData.fmtNum(q.need)})`, 16, UITheme.COL_INK, 580, 28, HorizontalTextAlignment.LEFT);
            dLbl.node.setPosition(0, 14, 0);
            const bar = makeProgressBar(card, 580, 14, done ? UITheme.COL_LEAF : UITheme.COL_PERSIM, '#DFCFB4');
            bar.root.setPosition(0, -14, 0);
            bar.setProgress(Math.min(1, cur / Math.max(1, q.need)));
            const rew = `奖励：${q.g}金` + (q.x > 0 ? ` + ${q.x}经验` : '');
            const rLbl = makeLabel(card, rew, 16, '#6E4C2D', 360, 26, HorizontalTextAlignment.LEFT);
            rLbl.node.setPosition(-114, -44, 0);
            const cBtn = this.makeTownBtn(card, 152, 38, done ? '领取奖励' : '未完成', done ? 'gold' : 'muted', 15, () => GameState.claimQuest(), !done);
            cBtn.node.setPosition(214, -44, 0);
        } else {
            const card = this.makeCard(cw, 86, false);
            makeLabel(card, '🎉 已达成全部目标！你已是名副其实的「山海谷主」', 17, UITheme.COL_LEAF_DARK, 580, 52, HorizontalTextAlignment.CENTER, true);
        }

        this.addSectionHeader('经营收益统计', `总收入 ${GameData.fmtNum(GameState.S.stats.earned)}金`);
        for (const p of GameData.PATHS) {
            const val = GameState.S.stats.byPath[p.id] || 0;
            const card = this.makeCard(cw, 56, false);
            const l1 = makeLabel(card, p.n, 16, UITheme.COL_INK, 260, 26, HorizontalTextAlignment.LEFT);
            l1.node.setPosition(-158, 0, 0);
            const l2 = makeLabel(card, `${GameData.fmtNum(val)} 金`, 16, UITheme.COL_WOOD_DARK, 230, 26, HorizontalTextAlignment.RIGHT);
            l2.node.setPosition(168, 0, 0);
        }
    }
}
