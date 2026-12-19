import { Button, HorizontalTextAlignment, Label, Layout, Node, ScrollView, tween, UIOpacity, UITransform, Vec3 } from 'cc';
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
    private scrollHint: Node;
    private scrollHintOp: UIOpacity;
    private hintVisible = true;

    constructor(parent: Node, w: number, h: number) {
        this.width = w;
        this.root = makeNode('TownStage', w, h, parent);
        // Keep clear of the horizontal rope-hanging map tabs while showcasing the sunset bridge & blossoms.
        // Add a unified warm wooden backing board behind the 3 frames running flush to the bottom dock.
        // Flush right underneath the unified rope tabs (hudY - 138) so zero river gap below & rock-steady tab switching!
        const topClear = Math.min(156, Math.max(120, Math.floor(h * 0.17)));
        const bottomExtend = 178;
        const viewH = Math.max(440, h - topClear + bottomExtend);
        const svY = (-topClear - bottomExtend) / 2;

        const woodBack = makeNode('TownWoodBacking', w - 6, viewH + 20, this.root);
        woodBack.setPosition(0, svY - 6, 0);
        drawBox(woodBack, w - 6, viewH + 20, '#8A5E3B', '#5A381C', 18, 3);

        const svRes = makeScrollView(this.root, w, viewH, 6, 6);
        svRes.root.setPosition(0, svY, 0);
        this.sv = svRes.scroll;
        this.content = svRes.content;

        // Cute floating scroll-down guide pill resting right above bottom dock
        const baseY = -h / 2 - 154;
        this.scrollHint = makeNode('TownScrollHint', 252, 34, this.root);
        this.scrollHint.setPosition(0, baseY, 0);
        drawBox(this.scrollHint, 252, 34, '#4A2C14EE', '#E8C27A', 17, 1.6, 1);
        const hLbl = makeLabel(this.scrollHint, '下滑查看更多商铺与街坊 ⌄', 16, '#FFF8E6', 252, 28, HorizontalTextAlignment.CENTER);
        hLbl.overflow = Label.Overflow.NONE;
        this.scrollHintOp = this.scrollHint.addComponent(UIOpacity);
        this.scrollHintOp.opacity = 240;

        // Gentle breathing bob
        tween(this.scrollHint)
            .to(0.75, { position: new Vec3(0, baseY + 5, 0) }, { easing: 'sineInOut' })
            .to(0.75, { position: new Vec3(0, baseY, 0) }, { easing: 'sineInOut' })
            .union()
            .repeatForever()
            .start();

        // Tap hint pill to smoothly scroll down
        const hBtn = this.scrollHint.addComponent(Button);
        hBtn.transition = Button.Transition.SCALE;
        hBtn.zoomScale = 0.94;
        this.scrollHint.on(Button.EventType.CLICK, () => {
            AudioManager.playClick();
            const maxOff = this.sv.getMaxScrollOffset();
            this.sv.scrollToOffset({ x: 0, y: Math.min(maxOff.y, 420) } as never, 0.35, true);
        });

        // Auto-fade hint once user scrolls past 40%
        svRes.root.on(ScrollView.EventType.SCROLLING, () => {
            const maxY = Math.max(1, this.sv.getMaxScrollOffset().y);
            const curY = this.sv.getScrollOffset().y;
            const shouldShow = curY < maxY * 0.42;
            if (shouldShow !== this.hintVisible) {
                this.hintVisible = shouldShow;
                tween(this.scrollHintOp).to(0.22, { opacity: shouldShow ? 240 : 0 }).start();
            }
        });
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

        // 3. 【灵谷镇商铺】 unified wooden+parchment container holding ALL 7 shops cleanly inside one frame!
        this.buildAllShopsUnifiedFrame(cw);

        // 4. 【灵谷镇街坊】 unified wooden+parchment frame matching SoilFrame, PartnerFrame & ShopGroupFrame
        this.buildNpcUnifiedFrame(cw);

        this.content.getComponent(Layout)?.updateLayout();
        this.sv.scrollToOffset(prevOff, 0, false);
    }

    private addSectionLabel(txt: string): void {
        const row = makeNode('SecLbl', this.width - 32, 36, this.content);
        applyPanelSprite(row, UIArt.HUD_CAPSULE, true);
        const l = makeLabel(row, `❖ ${txt}`, 16, '#FFFDF7', this.width - 72, 26, HorizontalTextAlignment.LEFT, false, '#462A15', 1.4);
        l.node.setPosition(0, 1, 0);
    }

    private buildSoilMasterFrame(cw: number): void {
        const fh = Math.round(cw * (301 / 665)); // ~308px preserving exact aspect ratio
        const frame = makeNode('SoilFrame', cw, fh, this.content);
        const sp = applyPanelSprite(frame, UIArt.TOWN_FRAME_SOIL, false);
        sp.trim = false;

        const redOk = GameState.isRedSoilUnlocked();

        // Top-right live 聊两句 button inside the wooden header area
        const talkBtn = this.makeTownBtn(frame, 108, 34, '聊两句', 'wood', 15, () => {
            AudioManager.playClick();
            GameState.talkToSoilMaster();
        });
        talkBtn.setPosition(cw / 2 - 96, fh / 2 - 66, 0);

        // Concise subtitle centered directly under the pot+shovel plaque (no shrink!)
        const sub = makeLabel(
            frame,
            redOk ? '黄土 → 黑土 → 红土（已满阶解锁）' : '黄土 → 黑土 → 红土（山海谷主解锁）',
            15,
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
                16,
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
                const b = this.makeTownBtn(cell, btnW, btnH, `勘探 ${GameData.fmtNum(cost)}`, 'wood', 13, () => {
                    AudioManager.playClick();
                    GameState.emit('reclaim_preview_requested', 'block', bi);
                });
                b.setPosition(txCenterX, -cellH * 0.18, 0);
            } else if (info.soil_tier === 0) {
                const cost = GameData.SOIL_TIERS[1].cost;
                const b = this.makeTownBtn(cell, btnW, btnH, `升黑土 ${GameData.fmtNum(cost)}`, 'gold', 13, () => {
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
                    13,
                    () => {
                        AudioManager.playClick();
                        GameState.upgradeBlockSoil(bi);
                    }
                );
                b.setPosition(txCenterX, -cellH * 0.18, 0);
            } else {
                const ml = makeLabel(cell, '已满阶红土', 14, UITheme.COL_LEAF_DARK, txW, 24, HorizontalTextAlignment.LEFT);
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
                statusText = '已约定回山海灵田串门，返回主谷即可相见';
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
                15,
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
            const stLbl = makeLabel(bub, statusText, 15, '#5E3D22', bubW - 18, bubH - 4, HorizontalTextAlignment.LEFT, false);
            stLbl.getComponent(UITransform)!.setContentSize(bubW - 22, bubH - 6);
            stLbl.overflow = Label.Overflow.SHRINK;
            stLbl.node.setPosition(0, 0, 0);

            // Right buttons
            if (unlocked) {
                const needGift = (act === 2 && !hs.gift1_done) || (act === 3 && !hs.gift2_done);
                const tb = this.makeTownBtn(card, 92, 34, '交谈', 'wood', 15, () => {
                    AudioManager.playClick();
                    GameState.interactHeroineInTown(hid);
                });
                tb.setPosition(innerW / 2 - 58, needGift ? 19 : 0, 0);

                if (needGift) {
                    const gb = this.makeTownBtn(card, 92, 34, '赠礼', 'gold', 15, () => {
                        AudioManager.playClick();
                        GameState.openGiftPicker(hid);
                    });
                    gb.setPosition(innerW / 2 - 58, -19, 0);
                }
            }
        });
    }

    private buildAllShopsUnifiedFrame(cw: number): void {
        const innerW = cw - 92;
        const padTop = 68;
        const padBot = 46;
        const gap = 10;

        // Calculate exact card heights dynamically for all shops
        const rows = GameData.TOWN_SHOPS.map((sh, idx) => {
            const unlk = GameState.isTownShopUnlocked(sh.id);
            const acceptedItems = GameData.INV_ORDER.filter((id) => (GameState.S.inv[id] || 0) > 0 && GameState.townShopAccepts(sh.id, id));
            if (idx === 0) {
                return { sh, idx, unlk, acceptedItems, cardH: 94, descText: unlk ? sh.desc : sh.lockTip, progText: '' };
            }
            let descText = sh.desc;
            let progText = '';
            if (!unlk) {
                if (sh.hidden) {
                    const have = GameState.S.crop_harvested[sh.unlockCrop || ''] || 0;
                    const crop = GameData.getCrop(sh.unlockCrop || '');
                    descText = `隐藏商铺：累计收获 ${sh.unlockNeed} 株「${crop ? crop.n : sh.unlockCrop}」后解锁`;
                    progText = `进度 ${have}/${sh.unlockNeed}`;
                } else {
                    const st = GameState.getTownShopReqStatus(sh.id);
                    descText = sh.lockTip;
                    progText = `进度 ${st.cur}/${st.need} · 需 Lv.${st.req_lv}`;
                }
            }
            const descW = innerW - 36;
            const charsPerLine = Math.max(20, Math.floor(descW / 15));
            const descLines = Math.max(1, Math.ceil(descText.length / charsPerLine));
            const descBoxH = Math.max(24, descLines * 22 + 4);
            const sellH = unlk ? (acceptedItems.length > 0 ? acceptedItems.length * 42 + 6 : 28) : 28;
            const cardH = 44 + descBoxH + sellH + 14;
            return { sh, idx, unlk, acceptedItems, cardH, descText, progText, descBoxH };
        });

        const listTotalH = rows.reduce((sum, r) => sum + r.cardH, 0) + gap * Math.max(0, rows.length - 1);
        const frameH = padTop + listTotalH + padBot;

        // Real hand-drawn 9-sliced 【灵谷镇商铺】 frame sprite matching SoilFrame & PartnerFrame!
        const frame = makeNode('ShopGroupFrame', cw, frameH, this.content);
        const frameSp = applyPanelSprite(frame, UIArt.TOWN_FRAME_SHOP, true);
        frameSp.trim = false;

        let curTopY = frameH / 2 - padTop;
        for (const r of rows) {
            const { sh, idx, unlk, acceptedItems, cardH, descText, progText } = r;
            const cy = curTopY - cardH / 2;
            const card = makeNode(`ShopItem_${sh.id}`, innerW, cardH, frame);
            card.setPosition(0, cy, 0);
            drawBox(card, innerW, cardH, unlk ? '#FDF7EA' : '#F2E7D2', unlk ? '#D2B892' : '#C4AC88', 12, 1.4);

            if (idx === 0) {
                // Featured shop (百草堂) with shopfront illustration — unified iconSz & leftPad across all 7 shops
                const iconSz = 64;
                const iconX = -innerW / 2 + iconSz / 2 + 14;
                const leftPad = 14 + iconSz + 16; // 94px — exact vertical alignment with all other shops
                const icon = makeNode('ShopIcon', iconSz, iconSz, card);
                icon.setPosition(iconX, 0, 0);
                const isp = applyPanelSprite(icon, UIArt.SHOP_BAICAO_V2, false);
                isp.trim = false;

                const tLeft = -innerW / 2 + leftPad;
                const titleW = Math.max(82, sh.n.length * 20 + 8);
                const tLbl = makeLabel(card, `${sh.n}`, 18, UITheme.COL_WOOD_DARK, titleW, 26, HorizontalTextAlignment.LEFT);
                tLbl.overflow = Label.Overflow.NONE;
                const tUI = tLbl.getComponent(UITransform)!;
                tUI.setAnchorPoint(0, 0.5);
                tUI.setContentSize(titleW, 26);
                tLbl.node.setPosition(tLeft, 18, 0);

                const tag = makeNode('MulTag', 100, 24, card);
                tag.setPosition(tLeft + titleW + 58, 18, 0);
                drawBox(tag, 100, 24, '#FBE29D', '#D29B3F', 10, 1.2);
                makeLabel(tag, `高价 ${sh.priceMul.toFixed(2)}×`, 13, '#6E3C0C', 96, 22, HorizontalTextAlignment.CENTER).overflow = Label.Overflow.NONE;

                const descW = innerW - leftPad - 130;
                const dLbl = makeLabel(card, descText, 15, '#5E3D22', descW, 46, HorizontalTextAlignment.LEFT, true);
                dLbl.overflow = Label.Overflow.CLAMP;
                dLbl.lineHeight = 22;
                dLbl.getComponent(UITransform)!.setContentSize(descW, 42);
                dLbl.node.setPosition(tLeft + descW / 2, -16, 0);

                const btnTxt = !unlk ? '未解锁' : (acceptedItems.length > 0 ? '出售1件' : '暂无货');
                const goBtn = this.makeTownBtn(card, 94, 34, btnTxt, unlk && acceptedItems.length > 0 ? 'gold' : 'muted', 13, () => {
                    AudioManager.playClick();
                    if (!unlk) {
                        GameState.emit('toast_requested', sh.lockTip || '尚未解锁该商铺', 'warn');
                        return;
                    }
                    if (acceptedItems.length > 0) GameState.sellToTownShop(sh.id, acceptedItems[0], 1);
                    else GameState.emit('toast_requested', '仓库暂无本店收购的货物', 'info');
                });
                goBtn.setPosition(innerW / 2 - 60, 0, 0);
            } else {
                const shopIconMap: Record<string, string> = {
                    qiongjiangfang: UIArt.SHOP_QIONGJIANG,
                    lingshouchaliao: UIArt.SHOP_LINGSHOU,
                    qizhenpu: UIArt.SHOP_QIZHEN,
                    bibo_niang: UIArt.SHOP_BIBO,
                    jiaoren_ge: UIArt.SHOP_JIAOREN,
                    longgong_hang: UIArt.SHOP_LONGGONG,
                };
                const iconRes = shopIconMap[sh.id];
                const iconSz = 64;
                const iconX = -innerW / 2 + iconSz / 2 + 14;
                const leftPad = 14 + iconSz + 16; // 94px — exact vertical alignment with 百草堂
                const hasIcon = !!iconRes;
                const topY = cardH / 2 - 24;
                const npc = GameData.getTownNpc(sh.npc);

                const descW = innerW - leftPad - 18;
                const descBoxH = r.descBoxH || 26;
                const dY = topY - 22 - descBoxH / 2;

                if (hasIcon) {
                    const icon = makeNode('ShopIcon', iconSz, iconSz, card);
                    icon.setPosition(iconX, (topY + dY) / 2, 0);
                    const isp = applyPanelSprite(icon, iconRes, false);
                    isp.trim = false;
                }

                const titleW = Math.max(82, sh.n.length * 20 + 8);
                const tLbl = makeLabel(card, sh.n, 18, UITheme.COL_WOOD_DARK, titleW, 28, HorizontalTextAlignment.LEFT);
                tLbl.overflow = Label.Overflow.NONE;
                const tUI = tLbl.getComponent(UITransform)!;
                tUI.setAnchorPoint(0, 0.5);
                tUI.setContentSize(titleW, 28);
                const titleLeftX = -innerW / 2 + leftPad;
                tLbl.node.setPosition(titleLeftX, topY, 0);

                const tag = makeNode('MulTag', 100, 24, card);
                tag.setPosition(titleLeftX + titleW + 58, topY, 0);
                drawBox(tag, 100, 24, sh.hidden ? '#F6D5C8' : '#FBE29D', sh.hidden ? '#B9644C' : '#D29B3F', 10, 1.2);
                makeLabel(
                    tag,
                    sh.hidden ? `${sh.priceMul.toFixed(2)}× 隐藏` : `高价 ${sh.priceMul.toFixed(2)}×`,
                    13,
                    sh.hidden ? '#7A2E1A' : '#6E3C0C',
                    92,
                    20,
                    HorizontalTextAlignment.CENTER
                ).overflow = Label.Overflow.NONE;

                if (npc) {
                    const npcPill = makeNode('NpcBadge', 112, 26, card);
                    npcPill.setPosition(innerW / 2 - 70, topY, 0);
                    drawBox(npcPill, 112, 26, '#EFE2C9', '#CDB28C', 11, 1.1);
                    makeLabel(npcPill, npc.n, 14, '#5E3D22', 104, 24, HorizontalTextAlignment.CENTER).overflow = Label.Overflow.NONE;
                }

                const dLbl = makeLabel(card, descText, 16, '#5E3D22', descW, descBoxH, HorizontalTextAlignment.LEFT, true);
                dLbl.lineHeight = 24;
                dLbl.overflow = Label.Overflow.CLAMP;
                dLbl.getComponent(UITransform)!.setContentSize(descW, descBoxH);
                dLbl.node.setPosition(-innerW / 2 + leftPad + descW / 2, dY, 0);

                const bottomTop = dY - descBoxH / 2 - 6;
                if (!unlk) {
                    const pPill = makeNode('ProgPill', 216, 24, card);
                    pPill.setPosition(-innerW / 2 + leftPad + 108, bottomTop - 10, 0);
                    drawBox(pPill, 216, 24, '#E7D8BD', '#C5AE8A', 10, 1.0);
                    makeLabel(pPill, `🔒 ${progText}`, 14, '#6E4C2D', 208, 22, HorizontalTextAlignment.CENTER).overflow = Label.Overflow.NONE;
                } else if (acceptedItems.length === 0) {
                    const el = makeLabel(card, '仓库暂无本店收购的货物', 15, '#8B6642', descW, 26, HorizontalTextAlignment.LEFT);
                    el.getComponent(UITransform)!.setContentSize(descW, 24);
                    el.node.setPosition(-innerW / 2 + leftPad + descW / 2, bottomTop - 12, 0);
                } else {
                    acceptedItems.forEach((itemId, sIdx) => {
                        const sy = bottomTop - 18 - sIdx * 42;
                        const have = GameState.S.inv[itemId];
                        const p = GameState.townPriceOf(sh.id, itemId);
                        const ilW = Math.max(180, innerW - leftPad - 204);
                        const il = makeLabel(card, `${GameState.ITEMS[itemId].n} ×${have}  (${p}金/件)`, 16, UITheme.COL_INK, ilW, 28, HorizontalTextAlignment.LEFT);
                        il.getComponent(UITransform)!.setContentSize(ilW, 26);
                        il.node.setPosition(-innerW / 2 + leftPad + ilW / 2, sy, 0);

                        this.makeTownBtn(card, 80, 34, '卖1件', 'wood', 14, () => {
                            AudioManager.playClick();
                            GameState.sellToTownShop(sh.id, itemId, 1);
                        }).setPosition(innerW / 2 - 146, sy, 0);
                        this.makeTownBtn(card, 86, 34, '全售', 'gold', 14, () => {
                            AudioManager.playClick();
                            GameState.sellToTownShop(sh.id, itemId, have);
                        }).setPosition(innerW / 2 - 58, sy, 0);
                    });
                }
            }
            curTopY -= cardH + gap;
        }
    }

    private buildNpcUnifiedFrame(cw: number): void {
        const npcs: Array<[string, string, string]> = [
            ['npc_a', 'A大夫', '百草堂'],
            ['npc_b', 'B掌柜', '丹香阁'],
            ['npc_c', 'C掌柜', '灵兽坊'],
            ['npc_d', 'D掌柜', '山海杂货铺'],
            ['npc_e', 'E掌柜', '镇子旅社'],
            ['npc_f', 'F小二', '水月茶肆'],
        ];
        const innerW = cw - 92;
        const padTop = 68;
        const padBot = 46;
        const rowH = 54;
        const gap = 10;
        const listTotalH = npcs.length * rowH + Math.max(0, npcs.length - 1) * gap;
        const frameH = padTop + listTotalH + padBot;

        // Dedicated 9-sliced hand-drawn wooden+parchment frame with blank carved plaque matching ShopGroupFrame 1:1
        const frame = makeNode('NpcGroupFrame', cw, frameH, this.content);
        const frameSp = applyPanelSprite(frame, UIArt.TOWN_FRAME_NPC, true);
        frameSp.trim = false;

        // Place crisp carved plaque title centered inside the authentic wooden plaque with rivets
        const plaqueW = 200;
        const plaqueH = 36;
        const pLbl = makeLabel(
            frame,
            '【灵谷镇街坊】',
            18,
            '#FFF3D1',
            plaqueW,
            plaqueH,
            HorizontalTextAlignment.CENTER,
            false,
            '#3E200B',
            1.6
        );
        pLbl.overflow = Label.Overflow.NONE;
        pLbl.node.setPosition(0, frameH / 2 - 30.5, 0);

        let curTopY = frameH / 2 - padTop;
        for (const [key, name, place] of npcs) {
            const cy = curTopY - rowH / 2;
            const card = makeNode(`NpcItem_${key}`, innerW, rowH, frame);
            card.setPosition(0, cy, 0);
            drawBox(card, innerW, rowH, '#FDF7EA', '#D2B892', 12, 1.4);

            const lW = innerW - 140;
            const l = makeLabel(card, `${name} · ${place}`, 17, UITheme.COL_WOOD_DARK, lW, 30, HorizontalTextAlignment.LEFT);
            l.getComponent(UITransform)!.setContentSize(lW, 28);
            l.node.setPosition(-innerW / 2 + 20 + lW / 2, 0, 0);

            const b = this.makeTownBtn(card, 96, 36, '聊两句', 'wood', 15, () => {
                AudioManager.playClick();
                GameState.talkToTownNpc(key);
            });
            b.setPosition(innerW / 2 - 60, 0, 0);

            curTopY -= rowH + gap;
        }
    }

    private buildShopHeaderFrame(cw: number): void {
        const sh = GameData.TOWN_SHOPS[0];
        if (!sh) return;
        const fh = Math.round(cw * (177 / 651)); // ~185px matching 03_linggu_town_layer_4
        const frame = makeNode('ShopFrame', cw, fh, this.content);
        const sp = applyPanelSprite(frame, UIArt.TOWN_FRAME_SHOP, false);
        sp.trim = false;

        const innerW = cw - 114;
        const innerH = fh - 104;
        const card = makeNode('ShopInner', innerW, innerH, frame);
        card.setPosition(0, -8, 0);
        drawBox(card, innerW, innerH, '#FDF7EA', '#D2B892', 12, 1.4);

        const iconSz = Math.min(62, innerH - 10);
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
        const descW = innerW - iconSz - 154;
        const dLbl = makeLabel(card, desc, 14, '#5E3D22', descW, 42, HorizontalTextAlignment.LEFT, true);
        dLbl.overflow = Label.Overflow.CLAMP;
        dLbl.lineHeight = 19;
        dLbl.getComponent(UITransform)!.setContentSize(descW, 42);
        dLbl.node.setPosition(tLeft + descW / 2, -18, 0);

        const acceptedItems = GameData.INV_ORDER.filter((id) => (GameState.S.inv[id] || 0) > 0 && GameState.townShopAccepts(sh.id, id));
        const btnTxt = !unlk ? '未解锁' : (acceptedItems.length > 0 ? '出售1件' : '暂无货');
        const goBtn = this.makeTownBtn(
            card,
            94,
            34,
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

        let descText = sh.desc;
        let progText = '';
        if (!unlk) {
            if (sh.hidden) {
                const have = GameState.S.crop_harvested[sh.unlockCrop || ''] || 0;
                const crop = GameData.getCrop(sh.unlockCrop || '');
                descText = `隐藏商铺：累计收获 ${sh.unlockNeed} 株「${crop ? crop.n : sh.unlockCrop}」后解锁`;
                progText = `进度 ${have}/${sh.unlockNeed}`;
            } else {
                const st = GameState.getTownShopReqStatus(sh.id);
                descText = sh.lockTip;
                progText = `进度 ${st.cur}/${st.need} · 需 Lv.${st.req_lv}`;
            }
        }

        const descW = cw - 64;
        const charsPerLine = Math.max(20, Math.floor(descW / 15));
        const descLines = Math.max(1, Math.ceil(descText.length / charsPerLine));
        const descBoxH = Math.max(28, descLines * 22 + 4);
        const sellH = unlk ? (acceptedItems.length > 0 ? acceptedItems.length * 42 + 8 : 30) : 28;
        const innerH = 44 + descBoxH + sellH + 14;
        const outerH = innerH + 12;

        // Unified warm wood outer border + cream parchment inner card matching 03_linggu_town.jpg
        const outer = makeNode('ShopCard', cw, outerH, this.content);
        drawBox(outer, cw, outerH, unlk ? '#9A6D46' : '#7D5B3E', '#523217', 16, 2.2);

        const card = makeNode('Inner', cw - 14, innerH, outer);
        drawBox(card, cw - 14, innerH, unlk ? '#FDF7EA' : '#F3E9D6', unlk ? '#D2B892' : '#C4AC88', 12, 1.4);

        const innerW = cw - 14;
        const topY = innerH / 2 - 24;
        const npc = GameData.getTownNpc(sh.npc);

        // Left title (anchor left edge cleanly so badge never overlaps regardless of shop name length!)
        const titleW = Math.max(82, sh.n.length * 20 + 8);
        const tLbl = makeLabel(card, sh.n, 18, UITheme.COL_WOOD_DARK, titleW, 28, HorizontalTextAlignment.LEFT);
        tLbl.overflow = Label.Overflow.NONE;
        const tUI = tLbl.getComponent(UITransform)!;
        tUI.setAnchorPoint(0, 0.5);
        tUI.setContentSize(titleW, 28);
        const titleLeftX = -innerW / 2 + 20;
        tLbl.node.setPosition(titleLeftX, topY, 0);

        // Golden/coral price multiplier pill placed cleanly to the right of the title
        const tag = makeNode('MulTag', 100, 24, card);
        tag.setPosition(titleLeftX + titleW + 58, topY, 0);
        drawBox(tag, 100, 24, sh.hidden ? '#F6D5C8' : '#FBE29D', sh.hidden ? '#B9644C' : '#D29B3F', 10, 1.2);
        const tagLbl = makeLabel(
            tag,
            sh.hidden ? `${sh.priceMul.toFixed(2)}× 隐藏` : `高价 ${sh.priceMul.toFixed(2)}×`,
            12,
            sh.hidden ? '#7A2E1A' : '#6E3C0C',
            88,
            20,
            HorizontalTextAlignment.CENTER
        );
        tagLbl.overflow = Label.Overflow.NONE;

        // Right NPC badge
        if (npc) {
            const npcPill = makeNode('NpcBadge', 112, 26, card);
            npcPill.setPosition(innerW / 2 - 70, topY, 0);
            drawBox(npcPill, 112, 26, '#EFE2C9', '#CDB28C', 11, 1.1);
            const npcLbl = makeLabel(npcPill, npc.n, 13, '#5E3D22', 102, 22, HorizontalTextAlignment.CENTER);
            npcLbl.overflow = Label.Overflow.NONE;
        }

        // Full-width wrapped description (readable 14px, never collapses to 100px!)
        const dY = topY - 22 - descBoxH / 2;
        const dLbl = makeLabel(card, descText, 14, '#5E3D22', descW, descBoxH, HorizontalTextAlignment.LEFT, true);
        dLbl.lineHeight = 21;
        dLbl.overflow = Label.Overflow.CLAMP;
        dLbl.getComponent(UITransform)!.setContentSize(descW, descBoxH);
        dLbl.node.setPosition(0, dY, 0);

        const bottomTop = dY - descBoxH / 2 - 6;
        if (!unlk) {
            const pPill = makeNode('ProgPill', 210, 24, card);
            pPill.setPosition(-innerW / 2 + 123, bottomTop - 10, 0);
            drawBox(pPill, 210, 24, '#E7D8BD', '#C5AE8A', 10, 1.0);
            const pLbl = makeLabel(pPill, `🔒 ${progText}`, 13, '#6E4C2D', 196, 20, HorizontalTextAlignment.CENTER);
            pLbl.overflow = Label.Overflow.NONE;
        } else if (acceptedItems.length === 0) {
            const el = makeLabel(card, '仓库暂无本店收购的货物', 15, '#8B6642', descW, 26, HorizontalTextAlignment.LEFT);
            el.getComponent(UITransform)!.setContentSize(descW, 24);
            el.node.setPosition(0, bottomTop - 12, 0);
        } else {
            acceptedItems.forEach((itemId, idx) => {
                const y = bottomTop - 18 - idx * 42;
                const have = GameState.S.inv[itemId];
                const p = GameState.townPriceOf(sh.id, itemId);
                const rowW = innerW - 36;
                const il = makeLabel(card, `${GameState.ITEMS[itemId].n} ×${have}  (${p}金/件)`, 14, UITheme.COL_INK, rowW - 190, 26, HorizontalTextAlignment.LEFT);
                il.getComponent(UITransform)!.setContentSize(rowW - 190, 26);
                il.node.setPosition(-innerW / 2 + 18 + (rowW - 190) / 2, y, 0);

                const b1 = this.makeTownBtn(card, 80, 34, '卖1件', 'wood', 14, () => {
                    AudioManager.playClick();
                    GameState.sellToTownShop(sh.id, itemId, 1);
                });
                b1.setPosition(innerW / 2 - 146, y, 0);
                const bAll = this.makeTownBtn(card, 86, 34, '全售', 'gold', 14, () => {
                    AudioManager.playClick();
                    GameState.sellToTownShop(sh.id, itemId, have);
                });
                bAll.setPosition(innerW / 2 - 58, y, 0);
            });
        }
    }
}
