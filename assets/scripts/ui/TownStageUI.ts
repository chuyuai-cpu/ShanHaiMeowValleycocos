import { Button, HorizontalTextAlignment, Label, Layout, Node, ScrollView, UITransform } from 'cc';
import { AudioManager } from '../core/AudioManager';
import { GameState, HeroineState } from '../core/GameState';
import { GameData } from '../data/GameData';
import {
    applyPanelSprite,
    destroyChildren,
    drawBox,
    makeLabel,
    makeNode,
    makeScrollView,
    UIArt,
    UITheme,
} from './UIHelper';

const SOIL_CUBES = [
    UIArt.SOIL_CUBE_0,
    UIArt.SOIL_CUBE_1,
    UIArt.SOIL_CUBE_2,
    UIArt.SOIL_CUBE_3,
    UIArt.SOIL_CUBE_4,
    UIArt.SOIL_CUBE_5,
];

export class TownStageUI {
    readonly root: Node;
    private sv: ScrollView;
    private content: Node;
    private width: number;

    constructor(parent: Node, w: number, h: number) {
        this.width = w;
        this.root = makeNode('TownStage', w, h, parent);
        // Keep clear of the horizontal rope-hanging map tabs while showcasing the sunset bridge & blossoms
        const topClear = Math.min(220, Math.max(150, Math.floor(h * 0.24)));
        const bottomExtend = 162;
        const viewH = Math.max(440, h - topClear + bottomExtend);
        const svRes = makeScrollView(this.root, w, viewH, 12, 8);
        svRes.root.setPosition(0, (-topClear - bottomExtend) / 2, 0);
        this.sv = svRes.scroll;
        this.content = svRes.content;
    }

    /** Crisp flat-drawn wooden/golden pill buttons matching 03_linggu_town reference (zero 9-slice squash). */
    private makeTownBtn(
        parent: Node,
        w: number,
        h: number,
        text: string,
        variant: 'wood' | 'gold' | 'water' | 'muted',
        fontSize: number,
        onClick: () => void
    ): Node {
        const node = makeNode('TownBtn', w, h, parent);
        const palette = {
            wood: { fill: '#7D512C', border: '#4A2B12', txt: '#FFFDF7', outline: '#3B200B' },
            gold: { fill: '#F0B64B', border: '#9A5F14', txt: '#4A2609', outline: '' },
            water: { fill: '#5796BA', border: '#27536E', txt: '#FFFDF7', outline: '#1E435A' },
            muted: { fill: '#B8A893', border: '#7D6D58', txt: '#4B3A2A', outline: '' },
        }[variant];

        drawBox(node, w, h, palette.fill, palette.border, Math.min(10, Math.floor(h * 0.34)), 1.6, 1);
        const lbl = makeLabel(
            node,
            text,
            fontSize,
            palette.txt,
            w - 10,
            h - 2,
            HorizontalTextAlignment.CENTER,
            false,
            palette.outline || undefined,
            1.2
        );
        lbl.node.setPosition(0, 1, 0);

        const btn = node.addComponent(Button);
        btn.transition = Button.Transition.SCALE;
        btn.zoomScale = 0.94;
        node.on(Button.EventType.CLICK, onClick);
        return node;
    }

    rebuild(): void {
        if (!GameState.S) return;
        const prevOff = this.sv.getScrollOffset();
        destroyChildren(this.content);
        const cw = this.width - 16;

        // 1. 【土匠 · 灵土坊】 rope-cornered wooden frame with 6 isometric soil cubes
        this.buildSoilMasterFrame(cw);

        // 2. 【小镇奇遇 · 伙伴交互】 rope-cornered floral frame with 陈芊芊 & 青禾
        this.buildPartnerFrame(cw);

        // 3. 【灵谷镇商铺】 rope-cornered wooden frame + featured shop (百草堂)
        this.buildShopHeaderFrame(cw);

        // Remaining shops (cards matching the exact warm cream style)
        for (let i = 1; i < GameData.TOWN_SHOPS.length; i++) {
            this.buildShopCard(cw - 16, GameData.TOWN_SHOPS[i]);
        }

        // 4. 灵谷镇街坊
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
            const card = makeNode('NpcCard', cw - 16, 56, this.content);
            drawBox(card, cw - 16, 56, '#FAF1DFF5', '#B99262', 14, 1.8);
            const l = makeLabel(card, `${name} · ${place}`, 15, UITheme.COL_WOOD_DARK, cw - 170, 26, HorizontalTextAlignment.LEFT);
            l.node.setPosition(-50, 0, 0);
            const b = this.makeTownBtn(card, 102, 34, '聊两句', 'wood', 13, () => {
                AudioManager.playClick();
                GameState.talkToTownNpc(key);
            });
            b.setPosition((cw - 16) / 2 - 66, 0, 0);
        }

        this.content.getComponent(Layout)?.updateLayout();
        this.sv.scrollToOffset(prevOff, 0, false);
    }

    private addSectionLabel(txt: string): void {
        const row = makeNode('SecLbl', this.width - 32, 36, this.content);
        applyPanelSprite(row, UIArt.HUD_CAPSULE, true);
        const l = makeLabel(row, `❖ ${txt}`, 14, '#FFFDF7', this.width - 72, 24, HorizontalTextAlignment.LEFT, false, '#462A15', 1.4);
        l.node.setPosition(0, 1, 0);
    }

    private buildSoilMasterFrame(cw: number): void {
        const fh = Math.round(cw * (301 / 665)); // ~308px preserving exact aspect ratio
        const frame = makeNode('SoilFrame', cw, fh, this.content);
        const sp = applyPanelSprite(frame, UIArt.TOWN_FRAME_SOIL, false);
        sp.trim = false;

        const redOk = GameState.isRedSoilUnlocked();

        // Top-right live 聊两句 button inside the wooden header area
        const talkBtn = this.makeTownBtn(frame, 108, 34, '聊两句', 'wood', 13, () => {
            AudioManager.playClick();
            GameState.talkToSoilMaster();
        });
        talkBtn.setPosition(cw / 2 - 96, fh / 2 - 66, 0);

        // Concise subtitle centered directly under the pot+shovel plaque (no shrink!)
        const sub = makeLabel(
            frame,
            redOk ? '黄土 → 黑土 → 红土（已满阶解锁）' : '黄土 → 黑土 → 红土（山海谷主解锁）',
            13,
            '#6E4C2D',
            320,
            26,
            HorizontalTextAlignment.CENTER
        );
        sub.overflow = Label.Overflow.NONE;
        sub.node.setPosition(0, fh / 2 - 70, 0);

        // 3 × 2 soil cube cards inside the cleaned parchment area
        const innerW = cw - 92;
        const cellGapX = 12;
        const cellGapY = 10;
        const cellW = Math.floor((innerW - cellGapX * 2) / 3);
        const cellH = Math.floor((fh - 142 - cellGapY) / 2);
        const gridTopY = fh / 2 - 94 - cellH / 2;

        for (let bi = 0; bi < GameData.BLOCK_COUNT; bi++) {
            const col = bi % 3;
            const row = Math.floor(bi / 3);
            const x = -innerW / 2 + cellW / 2 + col * (cellW + cellGapX);
            const y = gridTopY - row * (cellH + cellGapY);

            const info = GameState.getBlockInfo(bi);
            const tdef = GameData.SOIL_TIERS[info.soil_tier];
            const cell = makeNode(`BlockCell${bi}`, cellW, cellH, frame);
            cell.setPosition(x, y, 0);
            drawBox(cell, cellW, cellH, info.unlocked ? '#FDF6E8' : '#ECE2CF', '#D2B892', 12, 1.5);

            // Cute isometric soil cube icon on left
            const cubeSz = Math.min(54, cellH - 12);
            const cube = makeNode('Cube', cubeSz, cubeSz, cell);
            cube.setPosition(-cellW / 2 + cubeSz / 2 + 8, 0, 0);
            const csp = applyPanelSprite(cube, SOIL_CUBES[bi % 6], false);
            csp.trim = false;

            const txW = cellW - cubeSz - 20;
            const txCenterX = (-cellW / 2 + cubeSz + 14) + txW / 2;
            const nameLbl = makeLabel(
                cell,
                `第${bi + 1}格 · ${info.unlocked ? tdef.short : '未扩'}`,
                14,
                UITheme.COL_WOOD_DARK,
                txW,
                22,
                HorizontalTextAlignment.LEFT
            );
            nameLbl.overflow = Label.Overflow.SHRINK;
            nameLbl.node.setPosition(txCenterX, cellH * 0.22, 0);

            const btnW = Math.max(94, txW - 4);
            const btnH = 28;
            if (!info.unlocked) {
                const cost = GameData.BLOCK_COSTS[bi];
                const b = this.makeTownBtn(cell, btnW, btnH, `扩建 ${GameData.fmtNum(cost)}`, 'wood', 11, () => {
                    AudioManager.playClick();
                    GameState.unlockBlock(bi);
                });
                b.setPosition(txCenterX, -cellH * 0.18, 0);
            } else if (info.soil_tier === 0) {
                const cost = GameData.SOIL_TIERS[1].cost;
                const b = this.makeTownBtn(cell, btnW, btnH, `升黑土 ${GameData.fmtNum(cost)}`, 'gold', 11, () => {
                    AudioManager.playClick();
                    GameState.upgradeBlockSoil(bi);
                });
                b.setPosition(txCenterX, -cellH * 0.18, 0);
            } else if (info.soil_tier === 1) {
                const cost = GameData.SOIL_TIERS[2].cost;
                const b = this.makeTownBtn(
                    cell,
                    btnW,
                    btnH,
                    redOk ? `升红土 ${GameData.fmtNum(cost)}` : '谷主解锁',
                    redOk ? 'water' : 'muted',
                    11,
                    () => {
                        AudioManager.playClick();
                        GameState.upgradeBlockSoil(bi);
                    }
                );
                b.setPosition(txCenterX, -cellH * 0.18, 0);
            } else {
                const ml = makeLabel(cell, '已满阶红土', 12, UITheme.COL_LEAF_DARK, txW, 22, HorizontalTextAlignment.LEFT);
                ml.node.setPosition(txCenterX, -cellH * 0.18, 0);
            }
        }
    }

    private buildPartnerFrame(cw: number): void {
        const fh = Math.round(cw * (326 / 669)); // ~331px preserving exact aspect ratio
        const frame = makeNode('PartnerFrame', cw, fh, this.content);
        const sp = applyPanelSprite(frame, UIArt.TOWN_FRAME_PARTNER, false);
        sp.trim = false;

        const innerW = cw - 92;
        const rowH = Math.floor((fh - 118) / 2);
        const ids = ['chen_qianqian', 'qinghe'];

        ids.forEach((hid, idx) => {
            const hs = GameState.S.story[hid] as HeroineState;
            const name = hid === 'chen_qianqian' ? '陈芊芊' : '青禾';
            const act = hs.act || 0;
            const unlocked = act >= 1;

            const cardY = (fh / 2 - 74 - rowH / 2) - idx * (rowH + 10);
            const card = makeNode(`Partner_${hid}`, innerW, rowH, frame);
            card.setPosition(0, cardY, 0);
            drawBox(card, innerW, rowH, unlocked ? '#FDF7EA' : '#EFE5D4', '#D2B892', 14, 1.5);

            // Circular watercolor portrait
            const pSz = Math.min(78, rowH - 12);
            const portrait = makeNode('Portrait', pSz, pSz, card);
            portrait.setPosition(-innerW / 2 + pSz / 2 + 12, 0, 0);
            const psp = applyPanelSprite(
                portrait,
                hid === 'chen_qianqian' ? UIArt.PORTRAIT_CHEN_V2 : UIArt.PORTRAIT_QINGHE_V2,
                false
            );
            psp.trim = false;

            const needVisit = hid === 'chen_qianqian' ? 7 : 11;
            let statusText = '';
            if (!unlocked) {
                statusText = `多来灵谷镇走动即可偶遇（第${needVisit}次进镇触发）`;
            } else if (act === 1) {
                statusText = '已在镇上初逢，点击交谈继续了解近况';
            } else if (act === 2 && !hs.gift1_done) {
                statusText = hid === 'chen_qianqian' ? '需要：温性调理灵草（赠礼推进）' : '需要：解毒灵草（赠礼推进）';
            } else if (act === 3 && !hs.gift2_done) {
                statusText = hid === 'chen_qianqian' ? '需要：丹炉温补成品（赠礼推进）' : '需要：丹炉清毒/安神成品（赠礼推进）';
            } else if (act === 3 && hs.gift2_done) {
                statusText = '已约定回山海喵谷串门，返回主谷即可相见';
            } else if (act === 4) {
                statusText = `常来主谷串门中（来访 ${hs.revisit_count}/3 次）`;
            } else {
                statusText = '第一阶段相知达成 · 已解锁院内协助';
            }

            const textLeft = -innerW / 2 + pSz + 26;
            const rightReserve = unlocked ? 124 : 20;
            const textW = innerW - pSz - 26 - rightReserve;

            const nameLbl = makeLabel(card, name, 18, UITheme.COL_WOOD_DARK, 100, 26, HorizontalTextAlignment.LEFT);
            nameLbl.overflow = Label.Overflow.NONE;
            nameLbl.node.setPosition(textLeft + 50, rowH * 0.24, 0);

            const stageLbl = makeLabel(
                card,
                unlocked ? `阶段：第${act}幕` : `第${needVisit}次进镇解锁`,
                13,
                '#8B6642',
                160,
                22,
                HorizontalTextAlignment.LEFT
            );
            stageLbl.overflow = Label.Overflow.NONE;
            stageLbl.node.setPosition(textLeft + 150, rowH * 0.23, 0);

            // Clean 1-line speech bubble matching 03_linggu_town_layer_3
            const bubW = textW;
            const bubH = 34;
            const bub = makeNode('Speech', bubW, bubH, card);
            bub.setPosition(textLeft + bubW / 2, -rowH * 0.16, 0);
            drawBox(bub, bubW, bubH, '#EFE2C9', '#DEC6A2', 10, 1.0);
            const stLbl = makeLabel(bub, statusText, 13, '#5E3D22', bubW - 22, bubH - 6, HorizontalTextAlignment.LEFT, false);
            stLbl.getComponent(UITransform)!.setContentSize(bubW - 22, bubH - 6);
            stLbl.overflow = Label.Overflow.SHRINK;
            stLbl.node.setPosition(0, 0, 0);

            // Right buttons
            if (unlocked) {
                const needGift = (act === 2 && !hs.gift1_done) || (act === 3 && !hs.gift2_done);
                const tb = this.makeTownBtn(card, 92, 34, '交谈', 'wood', 13, () => {
                    AudioManager.playClick();
                    GameState.interactHeroineInTown(hid);
                });
                tb.setPosition(innerW / 2 - 58, needGift ? 19 : 0, 0);

                if (needGift) {
                    const gb = this.makeTownBtn(card, 92, 34, '赠礼', 'gold', 13, () => {
                        AudioManager.playClick();
                        GameState.openGiftPicker(hid);
                    });
                    gb.setPosition(innerW / 2 - 58, -19, 0);
                }
            }
        });
    }

    private buildShopHeaderFrame(cw: number): void {
        const sh = GameData.TOWN_SHOPS[0];
        if (!sh) return;
        const fh = Math.round(cw * (177 / 651)); // ~185px matching 03_linggu_town_layer_4
        const frame = makeNode('ShopFrame', cw, fh, this.content);
        const sp = applyPanelSprite(frame, UIArt.TOWN_FRAME_SHOP, false);
        sp.trim = false;

        const innerW = cw - 92;
        const innerH = fh - 86;
        const card = makeNode('ShopInner', innerW, innerH, frame);
        card.setPosition(0, -10, 0);
        drawBox(card, innerW, innerH, '#FDF7EA', '#D2B892', 12, 1.4);

        const iconSz = Math.min(72, innerH - 10);
        const icon = makeNode('ShopIcon', iconSz, iconSz, card);
        icon.setPosition(-innerW / 2 + iconSz / 2 + 12, 0, 0);
        const isp = applyPanelSprite(icon, UIArt.SHOP_BAICAO_V2, false);
        isp.trim = false;

        const unlk = GameState.isTownShopUnlocked(sh.id);
        const tLeft = -innerW / 2 + iconSz + 26;
        const titleLbl = makeLabel(card, `${sh.n}`, 18, UITheme.COL_WOOD_DARK, 110, 26, HorizontalTextAlignment.LEFT);
        titleLbl.overflow = Label.Overflow.NONE;
        titleLbl.node.setPosition(tLeft + 55, 15, 0);

        const tag = makeNode('MulTag', 112, 24, card);
        tag.setPosition(tLeft + 138, 15, 0);
        drawBox(tag, 112, 24, '#FBE29D', '#D29B3F', 10, 1.2);
        const tagLbl = makeLabel(tag, `高价 ${sh.priceMul.toFixed(2)}×`, 12, '#6E3C0C', 104, 20, HorizontalTextAlignment.CENTER);
        tagLbl.overflow = Label.Overflow.NONE;

        const desc = unlk ? sh.desc : `${sh.lockTip}`;
        const descW = innerW - iconSz - 160;
        const dLbl = makeLabel(card, desc, 13, '#6E4C2D', descW, 24, HorizontalTextAlignment.LEFT);
        dLbl.overflow = Label.Overflow.SHRINK;
        dLbl.node.setPosition(tLeft + descW / 2, -16, 0);

        const acceptedItems = GameData.INV_ORDER.filter((id) => (GameState.S.inv[id] || 0) > 0 && GameState.townShopAccepts(sh.id, id));
        const btnTxt = !unlk ? '未解锁' : (acceptedItems.length > 0 ? '出售1件' : '暂无货');
        const goBtn = this.makeTownBtn(
            card,
            98,
            38,
            btnTxt,
            unlk && acceptedItems.length > 0 ? 'gold' : 'muted',
            13,
            () => {
                AudioManager.playClick();
                if (!unlk) {
                    GameState.emit('toast_requested', sh.lockTip || '尚未解锁该商铺', 'warn');
                    return;
                }
                if (acceptedItems.length > 0) {
                    GameState.sellToTownShop(sh.id, acceptedItems[0], 1);
                } else {
                    GameState.emit('toast_requested', '仓库暂无本店收购的货物', 'info');
                }
            }
        );
        goBtn.setPosition(innerW / 2 - 62, 0, 0);
    }

    private buildShopCard(cw: number, sh: typeof GameData.TOWN_SHOPS[number]): void {
        const unlk = GameState.isTownShopUnlocked(sh.id);
        const acceptedItems = GameData.INV_ORDER.filter((id) => (GameState.S.inv[id] || 0) > 0 && GameState.townShopAccepts(sh.id, id));
        const h = !unlk ? 88 : (acceptedItems.length > 0 ? 88 + acceptedItems.length * 40 : 84);
        const card = makeNode('ShopCard', cw, h, this.content);
        drawBox(card, cw, h, unlk ? '#FAF1DFF5' : '#EDE2CEE8', '#B99262', 14, 1.8);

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
                el.node.setPosition(0, topY - 54, 0);
            } else {
                acceptedItems.forEach((itemId, idx) => {
                    const y = topY - 56 - idx * 38;
                    const have = GameState.S.inv[itemId];
                    const p = GameState.townPriceOf(sh.id, itemId);
                    const il = makeLabel(card, `${GameState.ITEMS[itemId].n} ×${have} (${p}金/件)`, 13, UITheme.COL_INK, cw - 216, 24, HorizontalTextAlignment.LEFT);
                    il.node.setPosition(-90, y, 0);

                    const b1 = this.makeTownBtn(card, 76, 30, '卖1件', 'wood', 12, () => {
                        AudioManager.playClick();
                        GameState.sellToTownShop(sh.id, itemId, 1);
                    });
                    b1.setPosition(cw / 2 - 144, y, 0);
                    const bAll = this.makeTownBtn(card, 82, 30, '全售', 'gold', 12, () => {
                        AudioManager.playClick();
                        GameState.sellToTownShop(sh.id, itemId, have);
                    });
                    bAll.setPosition(cw / 2 - 58, y, 0);
                });
            }
        }
    }
}
