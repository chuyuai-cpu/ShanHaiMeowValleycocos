import { HorizontalTextAlignment, Label, Layout, Node, Sprite } from 'cc';
import { AudioManager } from '../core/AudioManager';
import { GameState } from '../core/GameState';
import { GameData } from '../data/GameData';
import {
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
    readonly root: Node;
    private tabBtns: Map<string, { setStyle: (s: 'prime' | 'leaf' | 'water' | 'ghost' | 'danger', disabled?: boolean) => void; label: Label }> = new Map();
    private scrollContent: Node;
    private liveUpdaters: Array<() => void> = [];

    constructor(parent: Node, w: number, h: number) {
        this.root = makeNode('RightPanel', w, h, parent);
        drawBox(this.root, w, h, UITheme.COL_PANEL, UITheme.COL_WOOD, 14, 2, 3);

        // Top tab bar
        const tabBar = makeNode('TabBar', w - 16, 40, this.root);
        tabBar.setPosition(0, h / 2 - 28, 0);
        const tl = tabBar.addComponent(Layout);
        tl.type = Layout.Type.HORIZONTAL;
        tl.spacingX = 4;

        const btnW = Math.floor((w - 32) / GameData.TABS.length);
        for (const t of GameData.TABS) {
            const b = makeButton(tabBar, btnW, 34, t.n, 'ghost', 13, () => {
                AudioManager.playClick();
                GameState.S.tab = t.id;
                GameState.S.newTab[t.id] = false;
                GameState.saveSoon();
                this.rebuild();
            });
            this.tabBtns.set(t.id, b);
        }

        const sv = makeScrollView(this.root, w - 12, h - 60, 8, 8);
        sv.root.setPosition(0, -24, 0);
        this.scrollContent = sv.content;
    }

    private makeCard(w: number, h: number, locked = false): Node {
        const card = makeNode('Card', w, h, this.scrollContent);
        drawBox(card, w, h, locked ? UITheme.COL_CARD_LOCKED : UITheme.COL_CARD, locked ? '#B8A690' : UITheme.COL_WOOD, 10, 2, locked ? 0 : 2);
        return card;
    }

    private addSectionHeader(title: string, sub = ''): void {
        const row = makeNode('SecHdr', 350, 26, this.scrollContent);
        const lbl = makeLabel(row, title, 15, UITheme.COL_WOOD_DARK, 160, 24, HorizontalTextAlignment.LEFT);
        lbl.node.setPosition(-90, 0, 0);
        if (sub) {
            const sl = makeLabel(row, sub, 11, UITheme.COL_INKS, 180, 22, HorizontalTextAlignment.RIGHT);
            sl.node.setPosition(85, 0, 0);
        }
    }

    rebuild(): void {
        if (!GameState.S) return;
        GameState.panelDirty = false;
        this.liveUpdaters = [];
        this.scrollContent.removeAllChildren();

        const curTab = GameState.S.tab || 'market';
        for (const t of GameData.TABS) {
            const btn = this.tabBtns.get(t.id);
            if (!btn) continue;
            const hasNew = !!GameState.S.newTab[t.id];
            btn.label.string = hasNew ? `${t.n}●` : t.n;
            btn.setStyle(t.id === curTab ? 'prime' : 'ghost', false);
        }

        if (curTab === 'market') this.buildMarket();
        else if (curTab === 'work') this.buildWork();
        else if (curTab === 'beast') this.buildBeast();
        else if (curTab === 'build') this.buildBuild();
        else if (curTab === 'quest') this.buildQuest();
    }

    updateLive(): void {
        for (const fn of this.liveUpdaters) fn();
    }

    private buildMarket(): void {
        const cw = 352;
        this.addSectionHeader('种子货架', '点击购买种子');
        for (const c of GameData.CROPS) {
            if (c.terrain === 'water' && !GameState.isChengnanUnlocked()) continue;
            const unlk = GameState.S.level >= c.unlock;
            const card = this.makeCard(cw, 74, !unlk);

            const iconNode = makeNode('Icon', 40, 40, card);
            iconNode.setPosition(-144, 0, 0);
            const sp = iconNode.addComponent(Sprite);
            loadSprite(sp, GameData.cropIconRes(c.id, 2));

            const haveSeed = GameState.S.seeds[c.id] || 0;
            const mod = GameState.S.mods[c.id] || 1.0;
            const tag = mod >= 1.35 ? ' 🔥热销' : '';
            const tLbl = makeLabel(card, `${c.n}${tag} (库存:${haveSeed})`, 13, UITheme.COL_INK, 175, 22, HorizontalTextAlignment.LEFT);
            tLbl.node.setPosition(-30, 14, 0);

            const infoText = unlk
                ? `成熟${GameData.fmtTime(c.grow)} · 售${GameState.priceOf(c.id)}金 · ${c.terrain === 'water' ? '水田' : '旱地'}`
                : `Lv.${c.unlock} 解锁 (${c.terrain === 'water' ? '城南水田' : '山谷旱地'})`;
            const sLbl = makeLabel(card, infoText, 11, UITheme.COL_INKS, 185, 20, HorizontalTextAlignment.LEFT);
            sLbl.node.setPosition(-25, -10, 0);

            if (unlk) {
                const b1 = makeButton(card, 52, 26, `${c.seed}金×1`, 'leaf', 11, () => GameState.buySeed(c.id, 1));
                b1.node.setPosition(86, 14, 0);
                const b5 = makeButton(card, 52, 26, `×5`, 'water', 11, () => GameState.buySeed(c.id, 5));
                b5.node.setPosition(142, 14, 0);
            }
        }

        this.addSectionHeader('农资补给', '灵肥与驱虫药水');
        const fertOk = GameState.S.level >= GameData.FERTILIZER_UNLOCK_LEVEL;
        const fertCard = this.makeCard(cw, 66, !fertOk);
        const fHave = GameState.S.supplies.fertilizer || 0;
        const fl1 = makeLabel(fertCard, `草木滋养灵肥 (库存:${fHave})`, 13, UITheme.COL_INK, 200, 22, HorizontalTextAlignment.LEFT);
        fl1.node.setPosition(-68, 12, 0);
        const fl2 = makeLabel(fertCard, fertOk ? '单株产量 +1' : `Lv.${GameData.FERTILIZER_UNLOCK_LEVEL} 解锁`, 11, UITheme.COL_INKS, 200, 20, HorizontalTextAlignment.LEFT);
        fl2.node.setPosition(-68, -12, 0);
        if (fertOk) {
            const fb1 = makeButton(fertCard, 56, 26, `${GameData.FERTILIZER_DEF.cost}金×1`, 'leaf', 11, () => GameState.buyFertilizer(1));
            fb1.node.setPosition(86, 0, 0);
            const fb5 = makeButton(fertCard, 48, 26, '×5', 'water', 11, () => GameState.buyFertilizer(5));
            fb5.node.setPosition(142, 0, 0);
        }

        for (const pid of GameData.PEST_ORDER) {
            const pdef = GameData.PEST_DEFS[pid];
            const pCard = this.makeCard(cw, 62, false);
            const pHave = GameState.S.supplies[pdef.potion] || 0;
            const pl1 = makeLabel(pCard, `${pdef.potionN} (库存:${pHave})`, 13, UITheme.COL_INK, 200, 22, HorizontalTextAlignment.LEFT);
            pl1.node.setPosition(-68, 12, 0);
            const pl2 = makeLabel(pCard, `专治「${pdef.n}」虫害`, 11, UITheme.COL_INKS, 200, 20, HorizontalTextAlignment.LEFT);
            pl2.node.setPosition(-68, -12, 0);
            const pb1 = makeButton(pCard, 56, 26, `${pdef.potionCost}金×1`, 'leaf', 11, () => GameState.buyPotion(pid, 1));
            pb1.node.setPosition(86, 0, 0);
            const pb3 = makeButton(pCard, 48, 26, '×3', 'water', 11, () => GameState.buyPotion(pid, 3));
            pb3.node.setPosition(142, 0, 0);
        }

        this.addSectionHeader('仓库直售', '每日行情浮动');
        const sellAllRow = makeNode('SellAllRow', cw, 38, this.scrollContent);
        const saBtn = makeButton(sellAllRow, cw, 34, '一键全部出售', 'prime', 13, () => GameState.sellEverything());
        saBtn.node.setPosition(0, 0, 0);

        let hasInv = false;
        for (const id of GameData.INV_ORDER) {
            const qty = GameState.S.inv[id] || 0;
            if (qty <= 0) continue;
            hasInv = true;
            const it = GameState.ITEMS[id];
            const price = GameState.priceOf(id);
            const card = this.makeCard(cw, 60, false);

            const iconNode = makeNode('Icon', 34, 34, card);
            iconNode.setPosition(-148, 0, 0);
            loadSprite(iconNode.addComponent(Sprite), GameData.itemIconRes(id));

            const l1 = makeLabel(card, `${it.n} ×${qty}`, 13, UITheme.COL_INK, 160, 22, HorizontalTextAlignment.LEFT);
            l1.node.setPosition(-42, 12, 0);
            const l2 = makeLabel(card, `单价 ${price}金`, 11, UITheme.COL_INKS, 160, 20, HorizontalTextAlignment.LEFT);
            l2.node.setPosition(-42, -12, 0);

            const s1 = makeButton(card, 52, 26, '卖1个', 'ghost', 11, () => GameState.sellItem(id, false));
            s1.node.setPosition(84, 0, 0);
            const sAll = makeButton(card, 56, 26, '全卖', 'prime', 11, () => GameState.sellItem(id, true));
            sAll.node.setPosition(142, 0, 0);
        }
        if (!hasInv) {
            const emptyLbl = makeLabel(this.scrollContent, '仓库空空，快去收获灵草或领取灵兽产物吧～', 12, UITheme.COL_INKS, cw, 32, HorizontalTextAlignment.CENTER);
            emptyLbl.node.setPosition(0, 0, 0);
        }
    }

    private buildWork(): void {
        const cw = 352;
        this.addSectionHeader('山谷工坊', '深加工收益翻倍');
        for (const fdef of GameData.FACS) {
            const f = GameState.S.facs[fdef.id];
            const unlk = GameState.S.level >= fdef.unlock;
            const card = this.makeCard(cw, f.own ? 114 : 84, !unlk);

            const outMeta = GameState.ITEMS[fdef.out];
            const title = f.own ? `${fdef.n} Lv.${f.lv} → ${outMeta.n}` : `${fdef.n} → ${outMeta.n}`;
            const tLbl = makeLabel(card, title, 13, UITheme.COL_WOOD_DARK, 230, 22, HorizontalTextAlignment.LEFT);
            tLbl.node.setPosition(-50, f.own ? 38 : 22, 0);

            const inpStr = Object.keys(fdef.inp).map((k) => `${GameState.ITEMS[k].n}×${fdef.inp[k]}(有${GameState.S.inv[k] || 0})`).join(' + ');
            const dLbl = makeLabel(card, `原料：${inpStr}`, 11, UITheme.COL_INKS, 326, 20, HorizontalTextAlignment.LEFT);
            dLbl.node.setPosition(0, f.own ? 16 : -2, 0);

            if (!f.own) {
                if (unlk) {
                    const bBtn = makeButton(card, 120, 28, `建造 (${fdef.cost}金)`, 'prime', 12, () => GameState.buyFac(fdef.id));
                    bBtn.node.setPosition(104, -22, 0);
                } else {
                    const lLbl = makeLabel(card, `Lv.${fdef.unlock} 解锁`, 12, UITheme.COL_BAD, 110, 22, HorizontalTextAlignment.RIGHT);
                    lLbl.node.setPosition(108, -22, 0);
                }
                continue;
            }

            const bar = makeProgressBar(card, 210, 12, UITheme.COL_PERSIM);
            bar.root.setPosition(-60, -8, 0);
            const progLbl = makeLabel(card, '', 11, UITheme.COL_INK, 100, 20, HorizontalTextAlignment.RIGHT);
            progLbl.node.setPosition(112, -8, 0);

            const updateFacLive = () => {
                const st = GameState.S.facs[fdef.id];
                if (st.busy) {
                    const r = st.t / Math.max(0.1, st.need);
                    bar.setProgress(r);
                    progLbl.string = GameData.fmtTime(st.need - st.t);
                } else {
                    bar.setProgress(0);
                    progLbl.string = '空闲';
                }
            };
            updateFacLive();
            this.liveUpdaters.push(updateFacLive);

            const startBtn = makeButton(card, 100, 28, f.busy ? '炼制中...' : '开始加工', 'leaf', 12, () => GameState.startFac(fdef.id));
            startBtn.node.setPosition(-112, -36, 0);
            if (f.busy) startBtn.setStyle('leaf', true);

            if (f.lv < 3) {
                const upCost = fdef.up[f.lv - 1];
                const upBtn = makeButton(card, 116, 28, `升级 (${upCost}金)`, 'water', 11, () => GameState.upFac(fdef.id));
                upBtn.node.setPosition(6, -36, 0);
                if (f.busy) upBtn.setStyle('water', true);
            } else {
                const autoBtn = makeButton(card, 116, 28, f.auto ? '自动:开' : '自动:关', f.auto ? 'prime' : 'ghost', 11, () => GameState.toggleFacAuto(fdef.id));
                autoBtn.node.setPosition(6, -36, 0);
            }
        }
    }

    private buildBeast(): void {
        const cw = 352;
        const owned = GameState.beastsOwned();
        this.addSectionHeader('山海灵兽', `兽栏 ${owned}/${GameState.S.penSlots}`);
        if (GameState.S.penSlots < 5) {
            const pCost = GameData.PEN_COSTS[GameState.S.penSlots - 2];
            const row = makeNode('PenRow', cw, 38, this.scrollContent);
            makeButton(row, cw, 34, `扩建兽栏至 ${GameState.S.penSlots + 1} 格 (${pCost}金)`, 'water', 12, () => GameState.buyPen());
        }

        for (const bdef of GameData.BEASTS) {
            const st = GameState.S.beasts[bdef.id];
            const unlk = GameState.S.level >= bdef.unlock;
            const card = this.makeCard(cw, 92, !unlk);

            const iconNode = makeNode('Icon', 48, 48, card);
            iconNode.setPosition(-140, 8, 0);
            loadSprite(iconNode.addComponent(Sprite), GameData.beastIconRes(bdef.id));

            const title = `${bdef.n} · ${bdef.tag}`;
            const tLbl = makeLabel(card, title, 13, UITheme.COL_WOOD_DARK, 240, 22, HorizontalTextAlignment.LEFT);
            tLbl.node.setPosition(16, 26, 0);

            const descLbl = makeLabel(card, `${bdef.pdesc}（每${Math.round(bdef.period)}秒产出）`, 11, UITheme.COL_INKS, 240, 20, HorizontalTextAlignment.LEFT);
            descLbl.node.setPosition(16, 4, 0);

            if (st.own) {
                const bar = makeProgressBar(card, 160, 10, UITheme.COL_LEAF);
                bar.root.setPosition(-24, -22, 0);
                const tLbl2 = makeLabel(card, '', 11, UITheme.COL_INK, 70, 20, HorizontalTextAlignment.RIGHT);
                tLbl2.node.setPosition(92, -22, 0);
                const upd = () => {
                    const cur = GameState.S.beasts[bdef.id];
                    bar.setProgress(cur.t / Math.max(1, bdef.period));
                    tLbl2.string = GameData.fmtTime(bdef.period - cur.t);
                };
                upd();
                this.liveUpdaters.push(upd);
                const petBtn = makeButton(card, 64, 26, '摸摸头', 'ghost', 11, () => GameState.petBeast(bdef.id));
                petBtn.node.setPosition(136, -22, 0);
            } else if (unlk) {
                const adBtn = makeButton(card, 118, 28, `领养 (${bdef.cost}金)`, 'prime', 12, () => GameState.adoptBeast(bdef.id));
                adBtn.node.setPosition(104, -22, 0);
            } else {
                const lLbl = makeLabel(card, `Lv.${bdef.unlock} 解锁`, 12, UITheme.COL_BAD, 110, 22, HorizontalTextAlignment.RIGHT);
                lLbl.node.setPosition(108, -22, 0);
            }
        }
    }

    private buildBuild(): void {
        const cw = 352;
        this.addSectionHeader('农具升级', '提升浇水与收获效率');
        for (const k of ['shui', 'lian'] as const) {
            const tdef = GameData.TOOLS[k];
            const lv = GameState.S.tools[k];
            const card = this.makeCard(cw, 74, false);
            const l1 = makeLabel(card, `${tdef.n} Lv.${lv}`, 13, UITheme.COL_WOOD_DARK, 200, 22, HorizontalTextAlignment.LEFT);
            l1.node.setPosition(-68, 14, 0);
            const l2 = makeLabel(card, GameData.toolDesc(k, lv), 11, UITheme.COL_INKS, 200, 20, HorizontalTextAlignment.LEFT);
            l2.node.setPosition(-68, -12, 0);
            if (lv < 3) {
                const cost = tdef.cost[lv - 1];
                const gate = tdef.gate[lv - 1];
                const can = GameState.S.level >= gate;
                const btn = makeButton(card, 118, 28, can ? `升级 (${cost}金)` : `Lv.${gate}解锁`, 'water', 11, () => GameState.upTool(k));
                btn.node.setPosition(104, 0, 0);
                if (!can) btn.setStyle('water', true);
            } else {
                const maxLbl = makeLabel(card, '已满级', 12, UITheme.COL_LEAF_DARK, 90, 22, HorizontalTextAlignment.RIGHT);
                maxLbl.node.setPosition(116, 0, 0);
            }
        }

        this.addSectionHeader('灵田大格扩建', '共 6 大格 × 12 块');
        for (let bi = 1; bi < GameData.BLOCK_COUNT; bi++) {
            const blk = GameState.S.blocks[bi];
            const cost = GameData.BLOCK_COSTS[bi];
            const card = this.makeCard(cw, 58, !blk.unlocked);
            const l1 = makeLabel(card, `第 ${bi + 1} 大格 (12块灵田)`, 13, UITheme.COL_INK, 190, 22, HorizontalTextAlignment.LEFT);
            l1.node.setPosition(-72, 0, 0);
            if (blk.unlocked) {
                const btn = makeButton(card, 92, 26, GameState.S.active_block === bi ? '当前Viewing' : '切换过去', 'ghost', 11, () => GameState.setActiveBlock(bi));
                btn.label.string = GameState.S.active_block === bi ? '当前所在' : '切换过去';
                btn.node.setPosition(112, 0, 0);
            } else {
                const btn = makeButton(card, 112, 28, `扩建 (${GameData.fmtNum(cost)}金)`, 'prime', 11, () => GameState.unlockBlock(bi));
                btn.node.setPosition(104, 0, 0);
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
            const card = this.makeCard(cw, 56, !a.unlocked);
            const l = makeLabel(card, a.name, 13, UITheme.COL_INK, 210, 22, HorizontalTextAlignment.LEFT);
            l.node.setPosition(-60, 0, 0);
            const btn = makeButton(card, 90, 26, !a.unlocked ? '未解锁' : (on ? '已开启' : '已关闭'), on && a.unlocked ? 'leaf' : 'ghost', 11, () => GameState.toggleAuto(a.key));
            btn.node.setPosition(114, 0, 0);
            if (!a.unlocked) btn.setStyle('ghost', true);
        }
    }

    private buildQuest(): void {
        const cw = 352;
        const qi = GameState.S.qi;
        this.addSectionHeader('山海目标', `进度 ${qi}/${GameData.QUESTS.length}`);
        if (qi < GameData.QUESTS.length) {
            const q = GameData.QUESTS[qi];
            const cur = GameState.questProgress(q);
            const done = cur >= q.need;
            const card = this.makeCard(cw, 118, false);
            const tLbl = makeLabel(card, `当前目标：${q.t}`, 14, UITheme.COL_WOOD_DARK, 320, 24, HorizontalTextAlignment.LEFT);
            tLbl.node.setPosition(0, 38, 0);
            const dLbl = makeLabel(card, `${q.d} (${GameData.fmtNum(Math.min(cur, q.need))}/${GameData.fmtNum(q.need)})`, 12, UITheme.COL_INK, 320, 22, HorizontalTextAlignment.LEFT);
            dLbl.node.setPosition(0, 12, 0);
            const bar = makeProgressBar(card, 316, 12, done ? UITheme.COL_LEAF : UITheme.COL_PERSIM);
            bar.root.setPosition(0, -12, 0);
            bar.setProgress(Math.min(1, cur / Math.max(1, q.need)));
            const rew = `奖励：${q.g}金` + (q.x > 0 ? ` + ${q.x}经验` : '');
            const rLbl = makeLabel(card, rew, 12, UITheme.COL_INKS, 180, 22, HorizontalTextAlignment.LEFT);
            rLbl.node.setPosition(-70, -38, 0);
            const cBtn = makeButton(card, 116, 30, done ? '领取奖励' : '未完成', done ? 'leaf' : 'ghost', 12, () => GameState.claimQuest());
            cBtn.node.setPosition(100, -38, 0);
            if (!done) cBtn.setStyle('ghost', true);
        } else {
            const card = this.makeCard(cw, 74, false);
            makeLabel(card, '🎉 已达成全部目标！你已是名副其实的「山海谷主」', 13, UITheme.COL_LEAF_DARK, 320, 44, HorizontalTextAlignment.CENTER, true);
        }

        this.addSectionHeader('经营收益统计', `总收入 ${GameData.fmtNum(GameState.S.stats.earned)}金`);
        for (const p of GameData.PATHS) {
            const val = GameState.S.stats.byPath[p.id] || 0;
            const card = this.makeCard(cw, 42, false);
            const l1 = makeLabel(card, p.n, 12, UITheme.COL_INK, 160, 20, HorizontalTextAlignment.LEFT);
            l1.node.setPosition(-76, 0, 0);
            const l2 = makeLabel(card, `${GameData.fmtNum(val)} 金`, 12, UITheme.COL_WOOD_DARK, 140, 20, HorizontalTextAlignment.RIGHT);
            l2.node.setPosition(88, 0, 0);
        }
    }
}
