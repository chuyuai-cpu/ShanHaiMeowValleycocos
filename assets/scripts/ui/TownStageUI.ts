import { HorizontalTextAlignment, Layout, Node, ScrollView } from 'cc';
import { AudioManager } from '../core/AudioManager';
import { GameState, HeroineState } from '../core/GameState';
import { GameData } from '../data/GameData';
import {
    applyPanelSprite,
    destroyChildren,
    makeButton,
    makeLabel,
    makeNode,
    makeScrollView,
    UIArt,
    UITheme,
} from './UIHelper';

export class TownStageUI {
    readonly root: Node;
    private sv: ScrollView;
    private content: Node;
    private width: number;

    constructor(parent: Node, w: number, h: number) {
        this.width = w;
        this.root = makeNode('TownStage', w, h, parent);
        // Leave generous twilight lantern canal vista at top (~22% of stage)
        const skyPad = Math.min(180, Math.max(88, Math.floor(h * 0.21)));
        const viewH = Math.max(320, h - skyPad);
        const svRes = makeScrollView(this.root, w, viewH, 10, 10);
        svRes.root.setPosition(0, -skyPad / 2, 0);
        this.sv = svRes.scroll;
        this.content = svRes.content;
    }

    rebuild(): void {
        if (!GameState.S) return;
        const prevOff = this.sv.getScrollOffset();
        destroyChildren(this.content);
        const cw = this.width - 24;

        this.addSectionLabel('G土匠 · 灵土坊（6大格扩建与土壤升级）');
        this.buildSoilMasterCard(cw);

        this.addSectionLabel('小镇奇遇 · 伙伴交互');
        for (const hid of ['chen_qianqian', 'qinghe']) {
            this.buildHeroineCard(cw, hid);
        }

        this.addSectionLabel('灵谷镇街坊');
        const npcs: Array<[string, string, string]> = [
            ['npc_a', 'A大夫', '百草堂'],
            ['npc_b', 'B掌柜', '丹香阁'],
            ['npc_c', 'C掌柜', '灵兽坊'],
            ['npc_d', 'D掌柜', '山海杂货铺'],
            ['npc_e', 'E掌柜', '镇子旅社'],
            ['npc_f', 'F小二', '水月茶肆'],
        ];
        for (const [key, name, place] of npcs) {
            const card = this.makeCard(cw, 60, false);
            const l = makeLabel(card, `${name} · ${place}`, 15, UITheme.COL_INK, cw - 154, 26, HorizontalTextAlignment.LEFT);
            l.node.setPosition(-54, 0, 0);
            const b = makeButton(card, 104, 34, '聊两句', 'ghost', 13, () => {
                AudioManager.playClick();
                GameState.talkToTownNpc(key);
            });
            b.node.setPosition(cw / 2 - 68, 0, 0);
        }

        this.addSectionLabel('灵谷镇商铺（高价收购 · 好感加成）');
        for (const sh of GameData.TOWN_SHOPS) {
            this.buildShopCard(cw, sh);
        }
        this.content.getComponent(Layout)?.updateLayout();
        this.sv.scrollToOffset(prevOff, 0, false);
    }

    private addSectionLabel(txt: string): void {
        const row = makeNode('SecLbl', this.width - 24, 38, this.content);
        applyPanelSprite(row, UIArt.HUD_CAPSULE, true);
        const l = makeLabel(row, `❖ ${txt}`, 14, '#FFFDF7', this.width - 64, 26, HorizontalTextAlignment.LEFT, false, '#462A15', 1.4);
        l.node.setPosition(0, 1, 0);
    }

    private makeCard(w: number, h: number, locked = false): Node {
        const card = makeNode('TownCard', w, h, this.content);
        applyPanelSprite(card, locked ? UIArt.CARD_LOCKED : UIArt.CARD_PARCHMENT, true);
        return card;
    }

    private buildSoilMasterCard(cw: number): void {
        const card = this.makeCard(cw, 214, false);
        const redOk = GameState.isRedSoilUnlocked();

        const title = makeLabel(card, 'G土匠 · 灵土师', 16, UITheme.COL_WOOD_DARK, 240, 24, HorizontalTextAlignment.LEFT);
        title.node.setPosition(-cw / 2 + 140, 80, 0);

        const talkBtn = makeButton(card, 98, 32, '聊两句', 'ghost', 13, () => {
            AudioManager.playClick();
            GameState.talkToSoilMaster();
        });
        talkBtn.node.setPosition(cw / 2 - 68, 80, 0);

        const tip = makeLabel(
            card,
            `黄土(1.0×) → 黑土(1.25×,产量+1) → 红土(1.55×,产量+2,${redOk ? '已解锁' : '山海谷主解锁'})`,
            12, UITheme.COL_INKS, cw - 36, 22, HorizontalTextAlignment.LEFT
        );
        tip.node.setPosition(0, 50, 0);

        const cellW = Math.floor((cw - 56) / 3);
        for (let bi = 0; bi < GameData.BLOCK_COUNT; bi++) {
            const col = bi % 3;
            const row = Math.floor(bi / 3);
            const x = -cw / 2 + 18 + cellW / 2 + col * (cellW + 10);
            const y = 6 - row * 64;

            const info = GameState.getBlockInfo(bi);
            const tdef = GameData.SOIL_TIERS[info.soil_tier];
            const cell = makeNode(`BlockCell${bi}`, cellW, 56, card);
            cell.setPosition(x, y, 0);
            applyPanelSprite(cell, info.unlocked ? UIArt.CARD_PARCHMENT : UIArt.CARD_LOCKED, true);

            const l = makeLabel(cell, `第${bi + 1}格 · ${info.unlocked ? tdef.short : '未扩建'}`, 12, UITheme.COL_INK, cellW - 10, 18, HorizontalTextAlignment.CENTER);
            l.node.setPosition(0, 14, 0);

            if (!info.unlocked) {
                const cost = GameData.BLOCK_COSTS[bi];
                const b = makeButton(cell, cellW - 20, 24, `扩建${GameData.fmtNum(cost)}`, 'ghost', 11, () => GameState.unlockBlock(bi));
                b.node.setPosition(0, -11, 0);
            } else if (info.soil_tier === 0) {
                const cost = GameData.SOIL_TIERS[1].cost;
                const b = makeButton(cell, cellW - 20, 24, `升黑土${GameData.fmtNum(cost)}`, 'prime', 11, () => GameState.upgradeBlockSoil(bi));
                b.node.setPosition(0, -11, 0);
            } else if (info.soil_tier === 1) {
                const cost = GameData.SOIL_TIERS[2].cost;
                const b = makeButton(cell, cellW - 20, 24, redOk ? `升红土${GameData.fmtNum(cost)}` : '谷主解锁', 'water', 11, () => GameState.upgradeBlockSoil(bi));
                b.node.setPosition(0, -11, 0);
                if (!redOk) b.setStyle('ghost', true, true);
            } else {
                const ml = makeLabel(cell, '已满阶红土', 11, UITheme.COL_LEAF_DARK, cellW - 10, 20, HorizontalTextAlignment.CENTER);
                ml.node.setPosition(0, -11, 0);
            }
        }
    }

    private buildHeroineCard(cw: number, hid: string): void {
        const hs = GameState.S.story[hid] as HeroineState;
        const name = hid === 'chen_qianqian' ? '陈芊芊' : '青禾';
        const act = hs.act || 0;
        const unlocked = act >= 1;
        const card = this.makeCard(cw, 98, !unlocked);

        // Ghibli watercolor circular portrait medallion on the left
        const portrait = makeNode('Portrait', 72, 72, card);
        portrait.setPosition(-cw / 2 + 52, 0, 0);
        applyPanelSprite(portrait, hid === 'chen_qianqian' ? UIArt.PORTRAIT_CHEN : UIArt.PORTRAIT_QINGHE, false);

        let statusText = '';
        if (!unlocked) {
            const needVisit = hid === 'chen_qianqian' ? 7 : 11;
            statusText = `多来灵谷镇走动即可偶遇（第${needVisit}次进镇触发）`;
        } else if (act === 1) {
            statusText = '已在镇上初逢，点击交谈继续了解近况';
        } else if (act === 2 && !hs.gift1_done) {
            statusText = hid === 'chen_qianqian' ? '需要：温性调理灵草（赠礼推进）' : '需要：解毒灵草（赠礼推进）';
        } else if (act === 3 && !hs.gift2_done) {
            statusText = hid === 'chen_qianqian' ? '需要：丹炉温补成品（赠礼推进）' : '需要：丹炉清毒/安神成品（赠礼推进）';
        } else if (act === 3 && hs.gift2_done) {
            statusText = '已约定回山海喵谷主院串门，返回主谷即可相见';
        } else if (act === 4) {
            statusText = `常来主谷串门中（来访 ${hs.revisit_count}/3 次开启第5幕）`;
        } else {
            statusText = '第一阶段相知达成 · 已解锁院内自动化协助';
        }

        const l1 = makeLabel(card, name, 16, UITheme.COL_WOOD_DARK, 220, 24, HorizontalTextAlignment.LEFT);
        l1.node.setPosition(-cw / 2 + 210, 20, 0);
        const l2 = makeLabel(card, statusText, 12, UITheme.COL_INKS, cw - 300, 38, HorizontalTextAlignment.LEFT, true);
        l2.node.setPosition(-30, -14, 0);

        if (unlocked) {
            const needGift = (act === 2 && !hs.gift1_done) || (act === 3 && !hs.gift2_done);
            const tb = makeButton(card, 88, 34, '交谈', 'ghost', 13, () => {
                AudioManager.playClick();
                GameState.interactHeroineInTown(hid);
            });
            tb.node.setPosition(cw / 2 - 60, needGift ? 19 : 0, 0);

            if (needGift) {
                const gb = makeButton(card, 88, 34, '赠礼', 'prime', 13, () => {
                    AudioManager.playClick();
                    GameState.openGiftPicker(hid);
                });
                gb.node.setPosition(cw / 2 - 60, -19, 0);
            }
        }
    }

    private buildShopCard(cw: number, sh: typeof GameData.TOWN_SHOPS[number]): void {
        const unlk = GameState.isTownShopUnlocked(sh.id);
        const acceptedItems = GameData.INV_ORDER.filter((id) => (GameState.S.inv[id] || 0) > 0 && GameState.townShopAccepts(sh.id, id));
        const h = !unlk ? 92 : (acceptedItems.length > 0 ? 92 + acceptedItems.length * 40 : 88);
        const card = this.makeCard(cw, h, !unlk);

        const topY = h / 2 - 24;
        const npc = GameData.getTownNpc(sh.npc);
        const title = `${sh.n} (${sh.priceMul.toFixed(2)}×)${sh.hidden ? ' ★隐藏' : ''}`;
        const tLbl = makeLabel(card, title, 15, UITheme.COL_WOOD_DARK, cw - 170, 24, HorizontalTextAlignment.LEFT);
        tLbl.node.setPosition(-70, topY, 0);

        const npcLbl = makeLabel(card, npc ? npc.n : '', 12, UITheme.COL_INKS, 140, 22, HorizontalTextAlignment.RIGHT);
        npcLbl.node.setPosition(cw / 2 - 86, topY, 0);

        let descText = sh.desc;
        if (!unlk) {
            if (sh.hidden) {
                const have = GameState.S.crop_harvested[sh.unlockCrop || ''] || 0;
                const crop = GameData.getCrop(sh.unlockCrop || '');
                descText = `未解锁：累计收获 ${sh.unlockNeed} 株「${crop ? crop.n : sh.unlockCrop}」（当前 ${have}/${sh.unlockNeed}）`;
            } else {
                const st = GameState.getTownShopReqStatus(sh.id);
                descText = `${sh.lockTip}（当前 ${st.cur}/${st.need}，需Lv.${st.req_lv}）`;
            }
        }
        const dLbl = makeLabel(card, descText, 12, UITheme.COL_INKS, cw - 36, 30, HorizontalTextAlignment.LEFT, true);
        dLbl.node.setPosition(0, topY - 28, 0);

        if (unlk) {
            if (acceptedItems.length === 0) {
                const el = makeLabel(card, '仓库暂无本店收购的货物', 12, UITheme.COL_INKS, cw - 36, 22, HorizontalTextAlignment.LEFT);
                el.node.setPosition(0, topY - 56, 0);
            } else {
                acceptedItems.forEach((itemId, idx) => {
                    const y = topY - 58 - idx * 38;
                    const have = GameState.S.inv[itemId];
                    const p = GameState.townPriceOf(sh.id, itemId);
                    const il = makeLabel(card, `${GameState.ITEMS[itemId].n} ×${have} (${p}金/件)`, 13, UITheme.COL_INK, cw - 216, 24, HorizontalTextAlignment.LEFT);
                    il.node.setPosition(-90, y, 0);

                    const b1 = makeButton(card, 76, 30, '卖1件', 'ghost', 12, () => GameState.sellToTownShop(sh.id, itemId, 1));
                    b1.node.setPosition(cw / 2 - 144, y, 0);
                    const bAll = makeButton(card, 82, 30, '全售', 'prime', 12, () => GameState.sellToTownShop(sh.id, itemId, have));
                    bAll.node.setPosition(cw / 2 - 58, y, 0);
                });
            }
        }
    }
}
