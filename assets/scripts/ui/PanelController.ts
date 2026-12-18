import { Button, HorizontalTextAlignment, Label, Layout, Node, ScrollView, Sprite, Tween, tween, Vec3 } from 'cc';
import { AudioManager } from '../core/AudioManager';
import { GameState } from '../core/GameState';
import { GameData } from '../data/GameData';
import {
    addBlocker,
    destroyChildren,
    drawBox,
    loadSprite,
    makeButton,
    makeLabel,
    makeNode,
    makeProgressBar,
    makeScrollView,
    UITheme,
} from './UIHelper';

export class PanelController {
    readonly navRoot: Node;
    readonly drawerRoot: Node;
    private drawerCard: Node;
    private drawerTitleLbl: Label;
    private tabBtns: Map<string, { setStyle: (s: 'prime' | 'leaf' | 'water' | 'ghost' | 'danger', disabled?: boolean, keepClickable?: boolean) => void; label: Label }> = new Map();
    private scrollView: ScrollView;
    private scrollContent: Node;
    private liveUpdaters: Array<() => void> = [];
    private lastTab = '';
    private _open = false;

    constructor(parent: Node, visW: number, visH: number, navY: number, drawerH = 730) {
        const navW = 704;
        const navH = 66;
        this.navRoot = makeNode('BottomNav', navW, navH, parent);
        this.navRoot.setPosition(0, navY, 0);
        drawBox(this.navRoot, navW, navH, UITheme.COL_PANEL, UITheme.COL_WOOD, 18, 2, 3);

        const tabRow = makeNode('TabRow', navW - 20, 54, this.navRoot);
        const tl = tabRow.addComponent(Layout);
        tl.type = Layout.Type.HORIZONTAL;
        tl.spacingX = 8;

        const btnW = Math.floor((navW - 52) / GameData.TABS.length);
        for (const t of GameData.TABS) {
            const b = makeButton(tabRow, btnW, 48, t.n, 'ghost', 15, () => {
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
            this.tabBtns.set(t.id, b);
        }

        // Bottom Drawer Overlay
        this.drawerRoot = makeNode('DrawerOverlay', visW, visH, parent);
        const dim = makeNode('Dimmer', visW, visH, this.drawerRoot);
        addBlocker(dim);
        drawBox(dim, visW, visH, '#26170A66', '#00000000', 0, 0);
        const dimBtn = dim.addComponent(Button);
        dimBtn.transition = Button.Transition.NONE;
        dim.on(Button.EventType.CLICK, () => this.close());

        const dw = 704;
        this.drawerCard = makeNode('DrawerCard', dw, drawerH, this.drawerRoot);
        this.drawerCard.setPosition(0, navY + navH / 2 + drawerH / 2 + 8, 0);
        addBlocker(this.drawerCard);
        drawBox(this.drawerCard, dw, drawerH, UITheme.COL_PANEL, UITheme.COL_WOOD, 20, 3, 4);

        const hdr = makeNode('DrawerHeader', dw - 24, 48, this.drawerCard);
        hdr.setPosition(0, drawerH / 2 - 30, 0);
        this.drawerTitleLbl = makeLabel(hdr, '山海集市', 18, UITheme.COL_WOOD_DARK, 360, 28, HorizontalTextAlignment.LEFT);
        this.drawerTitleLbl.node.setPosition(-dw / 2 + 200, 0, 0);
        const closeBtn = makeButton(hdr, 102, 36, '收起 ✕', 'ghost', 14, () => {
            AudioManager.playClick();
            this.close();
        });
        closeBtn.node.setPosition(dw / 2 - 70, 0, 0);

        const sv = makeScrollView(this.drawerCard, dw - 18, drawerH - 72, 10, 10);
        sv.root.setPosition(0, -24, 0);
        this.scrollView = sv.scroll;
        this.scrollContent = sv.content;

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

    private refreshNavStyles(): void {
        if (!GameState.S) return;
        const curTab = GameState.S.tab || 'market';
        for (const t of GameData.TABS) {
            const btn = this.tabBtns.get(t.id);
            if (!btn) continue;
            const hasNew = !!GameState.S.newTab[t.id];
            btn.label.string = hasNew ? `${t.n}●` : t.n;
            btn.setStyle(this._open && t.id === curTab ? 'prime' : 'ghost', false);
        }
    }

    private makeCard(w: number, h: number, locked = false): Node {
        const card = makeNode('Card', w, h, this.scrollContent);
        drawBox(card, w, h, locked ? UITheme.COL_CARD_LOCKED : UITheme.COL_CARD, locked ? '#B8A690' : UITheme.COL_WOOD, 14, 2, locked ? 0 : 2);
        return card;
    }

    private addSectionHeader(title: string, sub = ''): void {
        const row = makeNode('SecHdr', 654, 30, this.scrollContent);
        const lbl = makeLabel(row, title, 16, UITheme.COL_WOOD_DARK, 300, 26, HorizontalTextAlignment.LEFT);
        lbl.node.setPosition(-172, 0, 0);
        if (sub) {
            const sl = makeLabel(row, sub, 13, UITheme.COL_INKS, 300, 24, HorizontalTextAlignment.RIGHT);
            sl.node.setPosition(172, 0, 0);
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
    }

    updateLive(): void {
        if (!this._open) return;
        for (const fn of this.liveUpdaters) fn();
    }

    private buildMarket(): void {
        const cw = 654;
        this.addSectionHeader('种子货架', '点击购买种子');
        for (const c of GameData.CROPS) {
            if (c.terrain === 'water' && !GameState.isChengnanUnlocked()) continue;
            const unlk = GameState.S.level >= c.unlock;
            const card = this.makeCard(cw, 84, !unlk);

            const iconNode = makeNode('Icon', 48, 48, card);
            iconNode.setPosition(-286, 0, 0);
            loadSprite(iconNode.addComponent(Sprite), GameData.cropIconRes(c.id, 2));

            const haveSeed = GameState.S.seeds[c.id] || 0;
            const mod = GameState.S.mods[c.id] || 1.0;
            const tag = mod >= 1.35 ? ' 🔥热销' : '';
            const tLbl = makeLabel(card, `${c.n}${tag} (库存:${haveSeed})`, 15, UITheme.COL_INK, 340, 24, HorizontalTextAlignment.LEFT);
            tLbl.node.setPosition(-74, 16, 0);

            const infoText = unlk
                ? `成熟${GameData.fmtTime(c.grow)} · 售${GameState.priceOf(c.id)}金 · ${c.terrain === 'water' ? '水田' : '旱地'}`
                : `Lv.${c.unlock} 解锁 (${c.terrain === 'water' ? '城南水田' : '山谷旱地'})`;
            const sLbl = makeLabel(card, infoText, 13, UITheme.COL_INKS, 360, 22, HorizontalTextAlignment.LEFT);
            sLbl.node.setPosition(-64, -14, 0);

            if (unlk) {
                const b1 = makeButton(card, 90, 36, `${c.seed}金×1`, 'leaf', 13, () => GameState.buySeed(c.id, 1));
                b1.node.setPosition(180, 0, 0);
                const b5 = makeButton(card, 68, 36, '×5', 'water', 13, () => GameState.buySeed(c.id, 5));
                b5.node.setPosition(270, 0, 0);
            }
        }

        this.addSectionHeader('农资补给', '灵肥与驱虫药水');
        const fertOk = GameState.S.level >= GameData.FERTILIZER_UNLOCK_LEVEL;
        const fertCard = this.makeCard(cw, 74, !fertOk);
        const fHave = GameState.S.supplies.fertilizer || 0;
        const fl1 = makeLabel(fertCard, `草木滋养灵肥 (库存:${fHave})`, 15, UITheme.COL_INK, 360, 24, HorizontalTextAlignment.LEFT);
        fl1.node.setPosition(-128, 14, 0);
        const fl2 = makeLabel(fertCard, fertOk ? '单株产量 +1' : `Lv.${GameData.FERTILIZER_UNLOCK_LEVEL} 解锁`, 13, UITheme.COL_INKS, 360, 22, HorizontalTextAlignment.LEFT);
        fl2.node.setPosition(-128, -14, 0);
        if (fertOk) {
            const fb1 = makeButton(fertCard, 90, 34, `${GameData.FERTILIZER_DEF.cost}金×1`, 'leaf', 12, () => GameState.buyFertilizer(1));
            fb1.node.setPosition(180, 0, 0);
            const fb5 = makeButton(fertCard, 68, 34, '×5', 'water', 13, () => GameState.buyFertilizer(5));
            fb5.node.setPosition(270, 0, 0);
        }

        for (const pid of GameData.PEST_ORDER) {
            const pdef = GameData.PEST_DEFS[pid];
            const pCard = this.makeCard(cw, 70, false);
            const pHave = GameState.S.supplies[pdef.potion] || 0;
            const pl1 = makeLabel(pCard, `${pdef.potionN} (库存:${pHave})`, 15, UITheme.COL_INK, 360, 24, HorizontalTextAlignment.LEFT);
            pl1.node.setPosition(-128, 14, 0);
            const pl2 = makeLabel(pCard, `专治「${pdef.n}」虫害`, 13, UITheme.COL_INKS, 360, 22, HorizontalTextAlignment.LEFT);
            pl2.node.setPosition(-128, -14, 0);
            const pb1 = makeButton(pCard, 90, 34, `${pdef.potionCost}金×1`, 'leaf', 12, () => GameState.buyPotion(pid, 1));
            pb1.node.setPosition(180, 0, 0);
            const pb3 = makeButton(pCard, 68, 34, '×3', 'water', 13, () => GameState.buyPotion(pid, 3));
            pb3.node.setPosition(270, 0, 0);
        }

        this.addSectionHeader('仓库直售', '每日行情浮动');
        const sellAllRow = makeNode('SellAllRow', cw, 44, this.scrollContent);
        makeButton(sellAllRow, cw, 40, '一键全部出售', 'prime', 15, () => GameState.sellEverything());

        let hasInv = false;
        for (const id of GameData.INV_ORDER) {
            const qty = GameState.S.inv[id] || 0;
            if (qty <= 0) continue;
            hasInv = true;
            const it = GameState.ITEMS[id];
            const price = GameState.priceOf(id);
            const card = this.makeCard(cw, 68, false);

            const iconNode = makeNode('Icon', 40, 40, card);
            iconNode.setPosition(-286, 0, 0);
            loadSprite(iconNode.addComponent(Sprite), GameData.itemIconRes(id));

            const l1 = makeLabel(card, `${it.n} ×${qty}`, 15, UITheme.COL_INK, 300, 24, HorizontalTextAlignment.LEFT);
            l1.node.setPosition(-96, 13, 0);
            const l2 = makeLabel(card, `单价 ${price}金`, 13, UITheme.COL_INKS, 300, 22, HorizontalTextAlignment.LEFT);
            l2.node.setPosition(-96, -13, 0);

            const s1 = makeButton(card, 84, 34, '卖1个', 'ghost', 13, () => GameState.sellItem(id, false));
            s1.node.setPosition(174, 0, 0);
            const sAll = makeButton(card, 84, 34, '全卖', 'prime', 13, () => GameState.sellItem(id, true));
            sAll.node.setPosition(268, 0, 0);
        }
        if (!hasInv) {
            makeLabel(this.scrollContent, '仓库空空，快去收获灵草或领取灵兽产物吧～', 14, UITheme.COL_INKS, cw, 36, HorizontalTextAlignment.CENTER);
        }
    }

    private buildWork(): void {
        const cw = 654;
        this.addSectionHeader('山谷工坊', '深加工收益翻倍');
        for (const fdef of GameData.FACS) {
            const f = GameState.S.facs[fdef.id];
            const unlk = GameState.S.level >= fdef.unlock;
            const card = this.makeCard(cw, f.own ? 132 : 94, !unlk);

            const outMeta = GameState.ITEMS[fdef.out];
            const title = f.own ? `${fdef.n} Lv.${f.lv} → ${outMeta.n}` : `${fdef.n} → ${outMeta.n}`;
            const tLbl = makeLabel(card, title, 16, UITheme.COL_WOOD_DARK, 420, 26, HorizontalTextAlignment.LEFT);
            tLbl.node.setPosition(-96, f.own ? 44 : 22, 0);

            const inpStr = Object.keys(fdef.inp).map((k) => `${GameState.ITEMS[k].n}×${fdef.inp[k]}(有${GameState.S.inv[k] || 0})`).join(' + ');
            const dLbl = makeLabel(card, `原料：${inpStr}`, 13, UITheme.COL_INKS, 610, 24, HorizontalTextAlignment.LEFT);
            dLbl.node.setPosition(0, f.own ? 16 : -6, 0);

            if (!f.own) {
                if (unlk) {
                    const bBtn = makeButton(card, 160, 36, `建造 (${fdef.cost}金)`, 'prime', 14, () => GameState.buyFac(fdef.id));
                    bBtn.node.setPosition(224, -18, 0);
                } else {
                    const lLbl = makeLabel(card, `Lv.${fdef.unlock} 解锁`, 14, UITheme.COL_BAD, 140, 24, HorizontalTextAlignment.RIGHT);
                    lLbl.node.setPosition(230, -18, 0);
                }
                continue;
            }

            const bar = makeProgressBar(card, 470, 14, UITheme.COL_PERSIM);
            bar.root.setPosition(-70, -10, 0);
            const progLbl = makeLabel(card, '', 13, UITheme.COL_INK, 120, 22, HorizontalTextAlignment.RIGHT);
            progLbl.node.setPosition(240, -10, 0);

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

            const startBtn = makeButton(card, 150, 34, f.busy ? '炼制中...' : '开始加工', 'leaf', 13, () => GameState.startFac(fdef.id));
            startBtn.node.setPosition(-228, -42, 0);
            if (f.busy) startBtn.setStyle('leaf', true);

            if (f.lv < 3) {
                const upCost = fdef.up[f.lv - 1];
                const upBtn = makeButton(card, 166, 34, `升级 (${upCost}金)`, 'water', 13, () => GameState.upFac(fdef.id));
                upBtn.node.setPosition(-44, -42, 0);
                if (f.busy) upBtn.setStyle('water', true);
            } else {
                const autoBtn = makeButton(card, 166, 34, f.auto ? '自动循环:开' : '自动循环:关', f.auto ? 'prime' : 'ghost', 13, () => GameState.toggleFacAuto(fdef.id));
                autoBtn.node.setPosition(-44, -42, 0);
            }
        }
    }

    private buildBeast(): void {
        const cw = 654;
        const owned = GameState.beastsOwned();
        this.addSectionHeader('山海灵兽', `兽栏 ${owned}/${GameState.S.penSlots}`);
        if (GameState.S.penSlots < 5) {
            const pCost = GameData.PEN_COSTS[GameState.S.penSlots - 2];
            const row = makeNode('PenRow', cw, 44, this.scrollContent);
            makeButton(row, cw, 40, `扩建兽栏至 ${GameState.S.penSlots + 1} 格 (${pCost}金)`, 'water', 14, () => GameState.buyPen());
        }

        for (const bdef of GameData.BEASTS) {
            const st = GameState.S.beasts[bdef.id];
            const unlk = GameState.S.level >= bdef.unlock;
            const card = this.makeCard(cw, 106, !unlk);

            const iconNode = makeNode('Icon', 56, 56, card);
            iconNode.setPosition(-276, 8, 0);
            loadSprite(iconNode.addComponent(Sprite), GameData.beastIconRes(bdef.id));

            const title = `${bdef.n} · ${bdef.tag}`;
            const tLbl = makeLabel(card, title, 16, UITheme.COL_WOOD_DARK, 460, 24, HorizontalTextAlignment.LEFT);
            tLbl.node.setPosition(6, 30, 0);

            const descLbl = makeLabel(card, `${bdef.pdesc}（每${Math.round(bdef.period)}秒产出）`, 13, UITheme.COL_INKS, 480, 22, HorizontalTextAlignment.LEFT);
            descLbl.node.setPosition(16, 4, 0);

            if (st.own) {
                const bar = makeProgressBar(card, 320, 12, UITheme.COL_LEAF);
                bar.root.setPosition(-64, -26, 0);
                const tLbl2 = makeLabel(card, '', 13, UITheme.COL_INK, 96, 22, HorizontalTextAlignment.RIGHT);
                tLbl2.node.setPosition(160, -26, 0);
                const upd = () => {
                    const cur = GameState.S.beasts[bdef.id];
                    bar.setProgress(cur.t / Math.max(1, bdef.period));
                    tLbl2.string = GameData.fmtTime(bdef.period - cur.t);
                };
                upd();
                this.liveUpdaters.push(upd);
                const petBtn = makeButton(card, 92, 32, '摸摸头', 'ghost', 13, () => GameState.petBeast(bdef.id));
                petBtn.node.setPosition(264, -26, 0);
            } else if (unlk) {
                const adBtn = makeButton(card, 160, 34, `领养 (${bdef.cost}金)`, 'prime', 14, () => GameState.adoptBeast(bdef.id));
                adBtn.node.setPosition(226, -24, 0);
            } else {
                const lLbl = makeLabel(card, `Lv.${bdef.unlock} 解锁`, 14, UITheme.COL_BAD, 140, 24, HorizontalTextAlignment.RIGHT);
                lLbl.node.setPosition(234, -24, 0);
            }
        }
    }

    private buildBuild(): void {
        const cw = 654;
        this.addSectionHeader('农具升级', '提升浇水与收获效率');
        for (const k of ['shui', 'lian'] as const) {
            const tdef = GameData.TOOLS[k];
            const lv = GameState.S.tools[k];
            const card = this.makeCard(cw, 84, false);
            const l1 = makeLabel(card, `${tdef.n} Lv.${lv}`, 16, UITheme.COL_WOOD_DARK, 380, 24, HorizontalTextAlignment.LEFT);
            l1.node.setPosition(-116, 15, 0);
            const l2 = makeLabel(card, GameData.toolDesc(k, lv), 13, UITheme.COL_INKS, 400, 22, HorizontalTextAlignment.LEFT);
            l2.node.setPosition(-106, -15, 0);
            if (lv < 3) {
                const cost = tdef.cost[lv - 1];
                const gate = tdef.gate[lv - 1];
                const can = GameState.S.level >= gate;
                const btn = makeButton(card, 156, 36, can ? `升级 (${cost}金)` : `Lv.${gate}解锁`, 'water', 13, () => GameState.upTool(k));
                btn.node.setPosition(226, 0, 0);
                if (!can) btn.setStyle('water', true, true);
            } else {
                const maxLbl = makeLabel(card, '已满级', 14, UITheme.COL_LEAF_DARK, 100, 24, HorizontalTextAlignment.RIGHT);
                maxLbl.node.setPosition(250, 0, 0);
            }
        }

        this.addSectionHeader('灵田大格扩建', '共 6 大格 × 12 块');
        for (let bi = 1; bi < GameData.BLOCK_COUNT; bi++) {
            const blk = GameState.S.blocks[bi];
            const cost = GameData.BLOCK_COSTS[bi];
            const card = this.makeCard(cw, 66, !blk.unlocked);
            const l1 = makeLabel(card, `第 ${bi + 1} 大格 (12块灵田)`, 15, UITheme.COL_INK, 360, 24, HorizontalTextAlignment.LEFT);
            l1.node.setPosition(-126, 0, 0);
            if (blk.unlocked) {
                const btn = makeButton(card, 130, 34, GameState.S.active_block === bi ? '当前所在' : '切换过去', 'ghost', 13, () => GameState.setActiveBlock(bi));
                btn.node.setPosition(238, 0, 0);
            } else {
                const btn = makeButton(card, 156, 34, `扩建 (${GameData.fmtNum(cost)}金)`, 'prime', 13, () => GameState.unlockBlock(bi));
                btn.node.setPosition(226, 0, 0);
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
            const card = this.makeCard(cw, 64, !a.unlocked);
            const l = makeLabel(card, a.name, 15, UITheme.COL_INK, 360, 24, HorizontalTextAlignment.LEFT);
            l.node.setPosition(-126, 0, 0);
            const btn = makeButton(card, 126, 34, !a.unlocked ? '未解锁' : (on ? '已开启' : '已关闭'), on && a.unlocked ? 'leaf' : 'ghost', 13, () => GameState.toggleAuto(a.key));
            btn.node.setPosition(238, 0, 0);
            if (!a.unlocked) btn.setStyle('ghost', true, true);
        }
    }

    private buildQuest(): void {
        const cw = 654;
        const qi = GameState.S.qi;
        this.addSectionHeader('山海目标', `进度 ${qi}/${GameData.QUESTS.length}`);
        if (qi < GameData.QUESTS.length) {
            const q = GameData.QUESTS[qi];
            const cur = GameState.questProgress(q);
            const done = cur >= q.need;
            const card = this.makeCard(cw, 134, false);
            const tLbl = makeLabel(card, `当前目标：${q.t}`, 16, UITheme.COL_WOOD_DARK, 600, 26, HorizontalTextAlignment.LEFT);
            tLbl.node.setPosition(0, 44, 0);
            const dLbl = makeLabel(card, `${q.d} (${GameData.fmtNum(Math.min(cur, q.need))}/${GameData.fmtNum(q.need)})`, 14, UITheme.COL_INK, 600, 24, HorizontalTextAlignment.LEFT);
            dLbl.node.setPosition(0, 14, 0);
            const bar = makeProgressBar(card, 600, 14, done ? UITheme.COL_LEAF : UITheme.COL_PERSIM);
            bar.root.setPosition(0, -14, 0);
            bar.setProgress(Math.min(1, cur / Math.max(1, q.need)));
            const rew = `奖励：${q.g}金` + (q.x > 0 ? ` + ${q.x}经验` : '');
            const rLbl = makeLabel(card, rew, 14, UITheme.COL_INKS, 360, 24, HorizontalTextAlignment.LEFT);
            rLbl.node.setPosition(-120, -44, 0);
            const cBtn = makeButton(card, 148, 36, done ? '领取奖励' : '未完成', done ? 'leaf' : 'ghost', 14, () => GameState.claimQuest());
            cBtn.node.setPosition(226, -44, 0);
            if (!done) cBtn.setStyle('ghost', true);
        } else {
            const card = this.makeCard(cw, 84, false);
            makeLabel(card, '🎉 已达成全部目标！你已是名副其实的「山海谷主」', 15, UITheme.COL_LEAF_DARK, 600, 48, HorizontalTextAlignment.CENTER, true);
        }

        this.addSectionHeader('经营收益统计', `总收入 ${GameData.fmtNum(GameState.S.stats.earned)}金`);
        for (const p of GameData.PATHS) {
            const val = GameState.S.stats.byPath[p.id] || 0;
            const card = this.makeCard(cw, 50, false);
            const l1 = makeLabel(card, p.n, 14, UITheme.COL_INK, 260, 24, HorizontalTextAlignment.LEFT);
            l1.node.setPosition(-170, 0, 0);
            const l2 = makeLabel(card, `${GameData.fmtNum(val)} 金`, 14, UITheme.COL_WOOD_DARK, 240, 24, HorizontalTextAlignment.RIGHT);
            l2.node.setPosition(176, 0, 0);
        }
    }
}
