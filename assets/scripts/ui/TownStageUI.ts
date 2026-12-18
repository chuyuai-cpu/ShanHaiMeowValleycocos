import { HorizontalTextAlignment, Node } from 'cc';
import { AudioManager } from '../core/AudioManager';
import { GameState, HeroineState } from '../core/GameState';
import { GameData } from '../data/GameData';
import { drawBox, makeButton, makeLabel, makeNode, makeScrollView, UITheme } from './UIHelper';

export class TownStageUI {
    readonly root: Node;
    private content: Node;
    private width: number;

    constructor(parent: Node, w: number, h: number) {
        this.width = w;
        this.root = makeNode('TownStage', w, h, parent);
        const sv = makeScrollView(this.root, w, h, 10, 10);
        this.content = sv.content;
    }

    rebuild(): void {
        if (!GameState.S) return;
        this.content.removeAllChildren();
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
            const card = this.makeCard(cw, 50, false);
            const l = makeLabel(card, `${name} · ${place}`, 13, UITheme.COL_INK, cw - 140, 24, HorizontalTextAlignment.LEFT);
            l.node.setPosition(-54, 0, 0);
            const b = makeButton(card, 90, 28, '聊两句', 'ghost', 12, () => {
                AudioManager.playClick();
                GameState.talkToTownNpc(key);
            });
            b.node.setPosition(cw / 2 - 60, 0, 0);
        }

        this.addSectionLabel('灵谷镇商铺（高价收购 · 好感加成）');
        for (const sh of GameData.TOWN_SHOPS) {
            this.buildShopCard(cw, sh);
        }
    }

    private addSectionLabel(txt: string): void {
        const row = makeNode('SecLbl', this.width - 24, 24, this.content);
        const l = makeLabel(row, txt, 14, UITheme.COL_WOOD_DARK, this.width - 30, 22, HorizontalTextAlignment.LEFT);
        l.node.setPosition(0, 0, 0);
    }

    private makeCard(w: number, h: number, locked = false): Node {
        const card = makeNode('TownCard', w, h, this.content);
        drawBox(card, w, h, locked ? UITheme.COL_CARD_LOCKED : UITheme.COL_CARD, locked ? '#B8A690' : UITheme.COL_WOOD, 12, 2, locked ? 0 : 2);
        return card;
    }

    private buildSoilMasterCard(cw: number): void {
        const card = this.makeCard(cw, 176, false);
        const redOk = GameState.isRedSoilUnlocked();

        const title = makeLabel(card, 'G土匠 · 灵土师', 14, UITheme.COL_WOOD_DARK, 220, 22, HorizontalTextAlignment.LEFT);
        title.node.setPosition(-cw / 2 + 125, 66, 0);

        const talkBtn = makeButton(card, 84, 26, '聊两句', 'ghost', 11, () => {
            AudioManager.playClick();
            GameState.talkToSoilMaster();
        });
        talkBtn.node.setPosition(cw / 2 - 58, 66, 0);

        const tip = makeLabel(
            card,
            `黄土(1.0×) → 黑土(1.25×,产量+1) → 红土(1.55×,产量+2,${redOk ? '已解锁' : '山海谷主解锁'})`,
            11, UITheme.COL_INKS, cw - 24, 20, HorizontalTextAlignment.LEFT
        );
        tip.node.setPosition(0, 40, 0);

        const cellW = Math.floor((cw - 44) / 3);
        for (let bi = 0; bi < GameData.BLOCK_COUNT; bi++) {
            const col = bi % 3;
            const row = Math.floor(bi / 3);
            const x = -cw / 2 + 16 + cellW / 2 + col * (cellW + 8);
            const y = 6 - row * 52;

            const info = GameState.getBlockInfo(bi);
            const tdef = GameData.SOIL_TIERS[info.soil_tier];
            const cell = makeNode(`BlockCell${bi}`, cellW, 46, card);
            cell.setPosition(x, y, 0);
            drawBox(cell, cellW, 46, info.unlocked ? '#FFF5E1' : '#E8DAC8', tdef.border, 8, 1);

            const l = makeLabel(cell, `第${bi + 1}格 · ${info.unlocked ? tdef.short : '未扩建'}`, 11, UITheme.COL_INK, cellW - 8, 16, HorizontalTextAlignment.CENTER);
            l.node.setPosition(0, 12, 0);

            if (!info.unlocked) {
                const cost = GameData.BLOCK_COSTS[bi];
                const b = makeButton(cell, cellW - 16, 20, `扩建${GameData.fmtNum(cost)}`, 'ghost', 10, () => GameState.unlockBlock(bi));
                b.node.setPosition(0, -10, 0);
            } else if (info.soil_tier === 0) {
                const cost = GameData.SOIL_TIERS[1].cost;
                const b = makeButton(cell, cellW - 16, 20, `升黑土${GameData.fmtNum(cost)}`, 'prime', 10, () => GameState.upgradeBlockSoil(bi));
                b.node.setPosition(0, -10, 0);
            } else if (info.soil_tier === 1) {
                const cost = GameData.SOIL_TIERS[2].cost;
                const b = makeButton(cell, cellW - 16, 20, redOk ? `升红土${GameData.fmtNum(cost)}` : '谷主解锁', 'water', 10, () => GameState.upgradeBlockSoil(bi));
                b.node.setPosition(0, -10, 0);
                if (!redOk) b.setStyle('ghost', true);
            } else {
                const ml = makeLabel(cell, '已满阶红土', 10, UITheme.COL_LEAF_DARK, cellW - 10, 18, HorizontalTextAlignment.CENTER);
                ml.node.setPosition(0, -10, 0);
            }
        }
    }

    private buildHeroineCard(cw: number, hid: string): void {
        const hs = GameState.S.story[hid] as HeroineState;
        const name = hid === 'chen_qianqian' ? '陈芊芊' : '青禾';
        const act = hs.act || 0;
        const unlocked = act >= 1;
        const card = this.makeCard(cw, 66, !unlocked);

        let statusText = '';
        if (!unlocked) {
            const needVisit = hid === 'chen_qianqian' ? 7 : 11;
            statusText = `多来灵谷镇走动即可偶遇（第${needVisit}次进镇触发）`;
        } else if (act === 1) {
            statusText = '已在镇上初逢，点击交谈继续了解她的近况';
        } else if (act === 2 && !hs.gift1_done) {
            statusText = hid === 'chen_qianqian' ? '需要：温性调理灵草（赠礼推进）' : '需要：解毒灵草（赠礼推进）';
        } else if (act === 3 && !hs.gift2_done) {
            statusText = hid === 'chen_qianqian' ? '需要：丹炉温补成品（赠礼推进）' : '需要：丹炉清毒/安神成品（赠礼推进）';
        } else if (act === 3 && hs.gift2_done) {
            statusText = '已约定回山海喵谷主院串门，返回山海喵谷即可相见';
        } else if (act === 4) {
            statusText = `常来主谷串门中（来访 ${hs.revisit_count}/3 次后开启第5幕）`;
        } else {
            statusText = '第一阶段相知达成 · 已解锁院内自动化协助';
        }

        const l1 = makeLabel(card, name, 14, UITheme.COL_WOOD_DARK, 180, 22, HorizontalTextAlignment.LEFT);
        l1.node.setPosition(-cw / 2 + 104, 14, 0);
        const l2 = makeLabel(card, statusText, 11, UITheme.COL_INKS, cw - 210, 22, HorizontalTextAlignment.LEFT);
        l2.node.setPosition(-90, -12, 0);

        if (unlocked) {
            const tb = makeButton(card, 74, 28, '交谈', 'ghost', 12, () => {
                AudioManager.playClick();
                GameState.interactHeroineInTown(hid);
            });
            tb.node.setPosition(cw / 2 - 128, 0, 0);

            if ((act === 2 && !hs.gift1_done) || (act === 3 && !hs.gift2_done)) {
                const gb = makeButton(card, 74, 28, '赠礼', 'prime', 12, () => {
                    AudioManager.playClick();
                    GameState.openGiftPicker(hid);
                });
                gb.node.setPosition(cw / 2 - 48, 0, 0);
            }
        }
    }

    private buildShopCard(cw: number, sh: typeof GameData.TOWN_SHOPS[number]): void {
        const unlk = GameState.isTownShopUnlocked(sh.id);
        const acceptedItems = GameData.INV_ORDER.filter((id) => (GameState.S.inv[id] || 0) > 0 && GameState.townShopAccepts(sh.id, id));
        const h = !unlk ? 76 : (acceptedItems.length > 0 ? 74 + Math.min(3, acceptedItems.length) * 34 : 74);
        const card = this.makeCard(cw, h, !unlk);

        const topY = h / 2 - 20;
        const npc = GameData.getTownNpc(sh.npc);
        const title = `${sh.n} (${sh.priceMul.toFixed(2)}×)${sh.hidden ? ' ★隐藏' : ''}`;
        const tLbl = makeLabel(card, title, 13, UITheme.COL_WOOD_DARK, cw - 150, 22, HorizontalTextAlignment.LEFT);
        tLbl.node.setPosition(-60, topY, 0);

        const npcLbl = makeLabel(card, npc ? npc.n : '', 11, UITheme.COL_INKS, 120, 20, HorizontalTextAlignment.RIGHT);
        npcLbl.node.setPosition(cw / 2 - 74, topY, 0);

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
        const dLbl = makeLabel(card, descText, 11, UITheme.COL_INKS, cw - 24, 24, HorizontalTextAlignment.LEFT);
        dLbl.node.setPosition(0, topY - 24, 0);

        if (unlk) {
            if (acceptedItems.length === 0) {
                const el = makeLabel(card, '仓库暂无本店收购的货物', 11, UITheme.COL_INKS, cw - 24, 20, HorizontalTextAlignment.LEFT);
                el.node.setPosition(0, topY - 48, 0);
            } else {
                acceptedItems.slice(0, 3).forEach((itemId, idx) => {
                    const y = topY - 50 - idx * 32;
                    const have = GameState.S.inv[itemId];
                    const p = GameState.townPriceOf(sh.id, itemId);
                    const il = makeLabel(card, `${GameState.ITEMS[itemId].n} ×${have} (${p}金/件)`, 12, UITheme.COL_INK, cw - 190, 22, HorizontalTextAlignment.LEFT);
                    il.node.setPosition(-80, y, 0);

                    const b1 = makeButton(card, 64, 24, '卖1件', 'ghost', 11, () => GameState.sellToTownShop(sh.id, itemId, 1));
                    b1.node.setPosition(cw / 2 - 122, y, 0);
                    const bAll = makeButton(card, 72, 24, '全售', 'prime', 11, () => GameState.sellToTownShop(sh.id, itemId, have));
                    bAll.node.setPosition(cw / 2 - 48, y, 0);
                });
            }
        }
    }
}
