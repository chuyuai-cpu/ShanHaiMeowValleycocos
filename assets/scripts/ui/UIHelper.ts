import {
    BlockInputEvents,
    Button,
    Color,
    Graphics,
    HorizontalTextAlignment,
    Label,
    LabelOutline,
    Layout,
    Layers,
    Mask,
    Node,
    resources,
    ScrollView,
    Sprite,
    SpriteFrame,
    TTFFont,
    UITransform,
    Vec2,
    VerticalTextAlignment,
    Widget,
} from 'cc';

export const UITheme = {
    COL_BG: '#F3ECE0',
    COL_BG_DARK: '#DFD3BE',
    COL_PANEL: '#FBF3E0F2',
    COL_PANEL_SOLID: '#FBF3E0',
    COL_CARD: '#FFF9ECF5',
    COL_CARD_LOCKED: '#EAE0CCE8',
    COL_WOOD: '#6E4728',
    COL_WOOD_DARK: '#462A15',
    COL_WOOD_LIGHT: '#9C6D43',
    COL_INK: '#3D2616',
    COL_INKS: '#74573E',
    COL_PERSIM: '#D86839',
    COL_PERSIM_DARK: '#8F3C1A',
    COL_LEAF: '#5B9E4E',
    COL_LEAF_DARK: '#32632C',
    COL_WATER: '#4D96BE',
    COL_WATER_DARK: '#245A78',
    COL_GOLD: '#E8A638',
    COL_GOLD_DARK: '#8C5212',
    COL_BAD: '#C34E3F',
    COL_CREAM: '#FFF9ECE8',
    COL_SAGE_SOFT: '#E5F0DF',
    COL_SKY_SOFT: '#E3F0F6',
};

export const UIArt = {
    SPLASH_SHANHAI: 'textures/ui_ghibli/splash_shanhai',
    PANEL_WOOD: 'textures/ui_ghibli/panel_wood_parchment',
    CARD_PARCHMENT: 'textures/ui_ghibli/card_parchment',
    CARD_LOCKED: 'textures/ui_ghibli/card_parchment_locked',
    HUD_CAPSULE: 'textures/ui_ghibli/hud_wood_capsule',
    WOOD_PLAQUE: 'textures/ui_ghibli/wood_plaque_title',
    DOCK_BAR: 'textures/ui_ghibli/wood_dock_bar',
    DOCK_ACTIVE: 'textures/ui_ghibli/wood_dock_active',
    SEED_TRAY: 'textures/ui_ghibli/seed_tray_wood',
    BTN_GOLD: 'textures/ui_ghibli/btn_gold',
    BTN_LEAF: 'textures/ui_ghibli/btn_leaf',
    BTN_WATER: 'textures/ui_ghibli/btn_water',
    BTN_WOOD: 'textures/ui_ghibli/btn_wood',
    BTN_DANGER: 'textures/ui_ghibli/btn_danger',
    BTN_ROUND_WOOD: 'textures/ui_ghibli/btn_round_wood',
    BADGE_LEVEL: 'textures/ui_ghibli/badge_level_ring',
    BADGE_LEVEL_BG: 'textures/ui_ghibli/badge_level_bg',
    BADGE_LEVEL_XP_RING: 'textures/ui_ghibli/badge_level_xp_ring',
    BADGE_LEVEL_LEAVES: 'textures/ui_ghibli/badge_level_leaves',
    ICON_SLOT: 'textures/ui_ghibli/icon_slot_circle',
    ORB_WATER: 'textures/ui_ghibli/orb_water',
    ORB_FERT: 'textures/ui_ghibli/orb_fert',
    ORB_HARVEST: 'textures/ui_ghibli/orb_harvest',
    TAB_MARKET: 'textures/ui_ghibli/tab_market',
    TAB_WORK: 'textures/ui_ghibli/tab_work',
    TAB_BEAST: 'textures/ui_ghibli/tab_beast',
    TAB_BUILD: 'textures/ui_ghibli/tab_build',
    TAB_QUEST: 'textures/ui_ghibli/tab_quest',
    PORTRAIT_CHEN: 'textures/ui_ghibli/portrait_chen_qianqian',
    PORTRAIT_QINGHE: 'textures/ui_ghibli/portrait_qinghe',
    PLOT_BED_DRY: 'textures/ui_ghibli/plot_bed_dry',
    PLOT_BED_WET: 'textures/ui_ghibli/plot_bed_wet',
    PLOT_BED_LOCKED: 'textures/ui_ghibli/plot_bed_locked',
    PLOT_BED_DRY_L: 'textures/ui_ghibli/plot_bed_dry_L',
    PLOT_BED_DRY_C: 'textures/ui_ghibli/plot_bed_dry_C',
    PLOT_BED_DRY_R: 'textures/ui_ghibli/plot_bed_dry_R',
    PLOT_BED_WET_L: 'textures/ui_ghibli/plot_bed_wet_L',
    PLOT_BED_WET_C: 'textures/ui_ghibli/plot_bed_wet_C',
    PLOT_BED_WET_R: 'textures/ui_ghibli/plot_bed_wet_R',
    PLOT_BED_LOCKED_L: 'textures/ui_ghibli/plot_bed_locked_L',
    PLOT_BED_LOCKED_C: 'textures/ui_ghibli/plot_bed_locked_C',
    PLOT_BED_LOCKED_R: 'textures/ui_ghibli/plot_bed_locked_R',
    NAV_DOCK_FULL: 'textures/ui_ghibli/nav_dock_full',
    NAV_CARD_PARCHMENT: 'textures/ui_ghibli/nav_card_parchment',
    BRANCH_HANGER: 'textures/ui_ghibli/branch_hanger',
    ICON_PADLOCK: 'textures/ui_ghibli/icon_padlock',
    TAB_BLOCK_ACTIVE: 'textures/ui_ghibli/tab_block_active',
    TAB_BLOCK_WOOD: 'textures/ui_ghibli/tab_block_wood',
    HUD_GOLD_DAY_PANEL: 'textures/ui_ghibli/hud_gold_day_panel',
    BTN_ROUND_WOOD_V2: 'textures/ui_ghibli/btn_round_wood_v2',
    BTN_ROUND_SPEAKER: 'textures/ui_ghibli/btn_round_speaker',
    BTN_ROUND_MUSIC: 'textures/ui_ghibli/btn_round_music',
    BTN_ROUND_MENU: 'textures/ui_ghibli/btn_round_menu',
    BRANCH_HANGER_V2: 'textures/ui_ghibli/branch_hanger_v2',
    MAP_SIGN_ACTIVE: 'textures/ui_ghibli/map_sign_active',
    MAP_SIGN_IDLE: 'textures/ui_ghibli/map_sign_idle',
    BLOCK_TAB_ACTIVE_V2: 'textures/ui_ghibli/block_tab_active_v2',
    BLOCK_TAB_WOOD_V2: 'textures/ui_ghibli/block_tab_wood_v2',
    BLOCK_LOCK_MINI: 'textures/ui_ghibli/block_lock_mini',
    SEED_TRAY_V2: 'textures/ui_ghibli/seed_tray_frame_v2',
    SEED_SLOT_RING_V2: 'textures/ui_ghibli/seed_slot_ring_v2',
    SEED_SLOT_ACTIVE_V2: 'textures/ui_ghibli/seed_slot_active_v2',
    TOWN_FRAME_SOIL: 'textures/ui_linggu/town_frame_soil',
    TOWN_FRAME_PARTNER: 'textures/ui_linggu/town_frame_partner',
    TOWN_FRAME_SHOP: 'textures/ui_linggu/town_frame_shop',
    TOWN_FRAME_NPC: 'textures/ui_linggu/town_frame_npc',
    PORTRAIT_CHEN_V2: 'textures/ui_linggu/portrait_chen_v2',
    PORTRAIT_QINGHE_V2: 'textures/ui_linggu/portrait_qinghe_v2',
    SHOP_BAICAO_V2: 'textures/ui_linggu/shop_baicao_v2',
    SHOP_QIONGJIANG: 'textures/ui_linggu/shop_qiongjiang',
    SHOP_LINGSHOU: 'textures/ui_linggu/shop_lingshou',
    SHOP_QIZHEN: 'textures/ui_linggu/shop_qizhen',
    SHOP_BIBO: 'textures/ui_linggu/shop_bibo',
    SHOP_JIAOREN: 'textures/ui_linggu/shop_jiaoren',
    SHOP_LONGGONG: 'textures/ui_linggu/shop_longgong',
    SOIL_CUBE_0: 'textures/ui_linggu/soil_cube_0',
    SOIL_CUBE_1: 'textures/ui_linggu/soil_cube_1',
    SOIL_CUBE_2: 'textures/ui_linggu/soil_cube_2',
    SOIL_CUBE_3: 'textures/ui_linggu/soil_cube_3',
    SOIL_CUBE_4: 'textures/ui_linggu/soil_cube_4',
    SOIL_CUBE_5: 'textures/ui_linggu/soil_cube_5',
    DOCK_WOOD_V2: 'textures/ui_linggu/dock_wood_v2',
    DOCK_WOOD_BASE_V2: 'textures/ui_linggu/dock_wood_base_v2',
    DOCK_SLOT_ACTIVE_V2: 'textures/ui_linggu/dock_slot_active_v2',
    DOCK_ICON_MARKET: 'textures/ui_linggu/dock_icon_market',
    DOCK_ICON_CRAFT: 'textures/ui_linggu/dock_icon_craft',
    DOCK_ICON_BEAST: 'textures/ui_linggu/dock_icon_beast',
    DOCK_ICON_BUILD: 'textures/ui_linggu/dock_icon_build',
    DOCK_ICON_QUEST: 'textures/ui_linggu/dock_icon_quest',
    ROPE_STRIP_V2: 'textures/ui_linggu/rope_strip_v2',
    TAB_SIGN_IDLE_V2: 'textures/ui_linggu/tab_sign_idle_v2',
    TAB_SIGN_ACTIVE_V2: 'textures/ui_linggu/tab_sign_active_v2',
    TOP_HUD_LEFT_V2: 'textures/ui_linggu/top_hud_left_v2',
    TOP_HUD_WEATHER_V2: 'textures/ui_linggu/top_hud_weather_v2',
    DRAWER_WOOD_FRAME_V2: 'textures/ui_linggu/drawer_wood_frame_v2',
    DRAWER_PARCHMENT_BG_V2: 'textures/ui_linggu/drawer_parchment_bg_v2',
    DRAWER_CARD_SLOT_V2: 'textures/ui_linggu/drawer_card_slot_v2',
    DIVIDER_VINE_LEFT: 'textures/ui_linggu/divider_vine_left',
    DIVIDER_VINE_RIGHT: 'textures/ui_linggu/divider_vine_right',
    BTN_PILL_GREEN_V2: 'textures/ui_linggu/btn_pill_green_v2',
    BTN_PILL_BLUE_V2: 'textures/ui_linggu/btn_pill_blue_v2',
    BTN_PILL_RED_V2: 'textures/ui_linggu/btn_pill_red_v2',
    BTN_PILL_WOOD_V2: 'textures/ui_linggu/btn_pill_wood_v2',
    BTN_BAR_GOLD_V2: 'textures/ui_linggu/btn_bar_gold_v2',
    STORY_BG_V2: 'textures/ui_story/story_bg_v2',
    STORY_CARD_FRAME_V2: 'textures/ui_story/story_card_frame_v2',
    STORY_PORTRAIT_CHEN_V2: 'textures/ui_story/story_portrait_chen_v2',
    STORY_BTN_CHOICE_V2: 'textures/ui_story/story_btn_choice_v2',
    STORY_BTN_NEXT_V2: 'textures/ui_story/story_btn_next_v2',
    STORY_RIBBON_LOC_V2: 'textures/ui_story/story_ribbon_loc_v2',
};

export type BtnStyle = 'prime' | 'leaf' | 'water' | 'ghost' | 'danger';

const spriteCache = new Map<string, SpriteFrame>();
const latestSpriteReq = new WeakMap<Sprite, string>();
let globalRoundedFont: TTFFont | null = null;
let globalRoundedFontLoading = false;
const pendingFontLabels: Label[] = [];

const pendingFontCallbacks: Array<() => void> = [];

export function loadGlobalRoundedFont(onDone?: () => void): void {
    if (globalRoundedFont && globalRoundedFont.isValid) {
        onDone?.();
        return;
    }
    if (onDone) pendingFontCallbacks.push(onDone);
    if (globalRoundedFontLoading) return;
    globalRoundedFontLoading = true;
    resources.load('fonts/SweiRoundedCN-Bold', TTFFont, (err, font) => {
        globalRoundedFontLoading = false;
        if (!err && font) {
            globalRoundedFont = font;
            for (const lbl of pendingFontLabels) {
                if (lbl && lbl.isValid) {
                    const ui = lbl.getComponent(UITransform);
                    const prevSz = ui ? ui.contentSize.clone() : null;
                    lbl.useSystemFont = false;
                    lbl.font = font;
                    if (ui && prevSz && prevSz.width > 0 && prevSz.height > 0) {
                        ui.setContentSize(prevSz.width, prevSz.height);
                    }
                }
            }
            pendingFontLabels.length = 0;
        }
        const cbs = pendingFontCallbacks.splice(0, pendingFontCallbacks.length);
        for (const cb of cbs) cb();
    });
}

function applyRoundedFont(lbl: Label): void {
    if (globalRoundedFont && globalRoundedFont.isValid) {
        lbl.useSystemFont = false;
        lbl.font = globalRoundedFont;
    } else {
        pendingFontLabels.push(lbl);
        loadGlobalRoundedFont();
    }
}

export function hexColor(hex: string, alpha = 255): Color {
    const clean = hex.replace('#', '');
    const r = parseInt(clean.slice(0, 2), 16) || 0;
    const g = parseInt(clean.slice(2, 4), 16) || 0;
    const b = parseInt(clean.slice(4, 6), 16) || 0;
    const a = clean.length >= 8 ? parseInt(clean.slice(6, 8), 16) : alpha;
    return new Color(r, g, b, a);
}

export function preloadUIArt(
    onProgress?: (loaded: number, total: number) => void,
    onComplete?: () => void
): void {
    const paths = Object.values(UIArt);
    const total = paths.length + 1;
    let loaded = 0;
    let completed = false;

    const markOne = () => {
        loaded++;
        onProgress?.(loaded, total);
        if (!completed && loaded >= total) {
            completed = true;
            onComplete?.();
        }
    };

    loadGlobalRoundedFont(markOne);
    for (const p of paths) {
        const fullPath = `${p}/spriteFrame`;
        const cached = spriteCache.get(fullPath);
        if (cached && cached.isValid) {
            markOne();
            continue;
        }
        resources.load(fullPath, SpriteFrame, (err, sf) => {
            if (!err && sf) spriteCache.set(fullPath, sf);
            markOne();
        });
    }
}

export function loadSprite(sprite: Sprite, resPath: string, sliced = false): void {
    sprite.sizeMode = Sprite.SizeMode.CUSTOM;
    sprite.type = sliced ? Sprite.Type.SLICED : Sprite.Type.SIMPLE;
    const fullPath = `${resPath}/spriteFrame`;
    latestSpriteReq.set(sprite, fullPath);
    const cached = spriteCache.get(fullPath);
    if (cached && cached.isValid) {
        sprite.spriteFrame = cached;
        return;
    }
    resources.load(fullPath, SpriteFrame, (err, sf) => {
        if (err || !sf) return;
        spriteCache.set(fullPath, sf);
        if (sprite && sprite.isValid && latestSpriteReq.get(sprite) === fullPath) {
            sprite.sizeMode = Sprite.SizeMode.CUSTOM;
            sprite.type = sliced ? Sprite.Type.SLICED : Sprite.Type.SIMPLE;
            sprite.spriteFrame = sf;
        }
    });
}

export function applyPanelSprite(node: Node, resPath: string, sliced = true, tintHex?: string): Sprite {
    let sp = node.getComponent(Sprite);
    if (!sp) sp = node.addComponent(Sprite);
    if (tintHex) sp.color = hexColor(tintHex);
    else sp.color = new Color(255, 255, 255, 255);
    loadSprite(sp, resPath, sliced);
    return sp;
}

export function makeRadialProgressRing(
    parent: Node,
    size: number,
    resPath: string,
    fillStart = 0.25,
    clockwise = true
): { root: Node; setProgress: (ratio: number) => void } {
    const root = makeNode('RadialXpRing', size, size, parent);
    const sp = root.addComponent(Sprite);
    sp.trim = false;
    sp.sizeMode = Sprite.SizeMode.CUSTOM;
    sp.type = Sprite.Type.FILLED;
    sp.fillType = Sprite.FillType.RADIAL;
    sp.fillCenter = new Vec2(0.5, 0.5);
    sp.fillStart = fillStart;
    let curRatio = 0;

    const applyRange = () => {
        const r = Math.max(0, Math.min(1, curRatio));
        sp.fillRange = clockwise ? -r : r;
    };

    const fullPath = `${resPath}/spriteFrame`;
    const applyFrame = (sf: SpriteFrame) => {
        if (!sp || !sp.isValid) return;
        sp.trim = false;
        sp.sizeMode = Sprite.SizeMode.CUSTOM;
        sp.type = Sprite.Type.FILLED;
        sp.fillType = Sprite.FillType.RADIAL;
        sp.fillCenter = new Vec2(0.5, 0.5);
        sp.fillStart = fillStart;
        sp.spriteFrame = sf;
        applyRange();
    };

    const cached = spriteCache.get(fullPath);
    if (cached && cached.isValid) {
        applyFrame(cached);
    } else {
        resources.load(fullPath, SpriteFrame, (err, sf) => {
            if (err || !sf) return;
            spriteCache.set(fullPath, sf);
            applyFrame(sf);
        });
    }

    const setProgress = (ratio: number) => {
        curRatio = ratio;
        applyRange();
    };
    applyRange();
    return { root, setProgress };
}

export function makeNode(name: string, w: number, h: number, parent?: Node): Node {
    const node = new Node(name);
    node.layer = Layers.Enum.UI_2D;
    const ui = node.addComponent(UITransform);
    ui.setContentSize(w, h);
    if (parent) parent.addChild(node);
    return node;
}

export function drawBox(
    node: Node,
    w: number,
    h: number,
    bgHex: string,
    borderHex = '#6E4728',
    radius = 12,
    borderWidth = 1.6,
    shadowDepth = 0
): Graphics {
    let g = node.getComponent(Graphics);
    if (!g) g = node.addComponent(Graphics);
    g.clear();
    const x = -w / 2;
    const y = -h / 2;
    if (shadowDepth > 0) {
        g.fillColor = hexColor('#342212', 46);
        g.roundRect(x + 1, y - shadowDepth - 1, w, h, radius);
        g.fill();
    }
    g.fillColor = hexColor(bgHex);
    g.roundRect(x, y, w, h, radius);
    g.fill();
    if (borderWidth > 0 && borderHex !== '#00000000') {
        g.strokeColor = hexColor(borderHex);
        g.lineWidth = borderWidth;
        g.roundRect(x, y, w, h, radius);
        g.stroke();
    }
    return g;
}

export function setLabelOutline(lbl: Label, hex: string, width = 1.6): void {
    let ol = lbl.node.getComponent(LabelOutline);
    if (!ol) ol = lbl.node.addComponent(LabelOutline);
    ol.color = hexColor(hex);
    ol.width = width;
    ol.enabled = width > 0;
}

export function makeLabel(
    parent: Node,
    text: string,
    fontSize = 14,
    colorHex = UITheme.COL_INK,
    w = 0,
    h = 0,
    align: HorizontalTextAlignment = HorizontalTextAlignment.LEFT,
    wrap = false,
    outlineHex?: string,
    outlineWidth = 1.5
): Label {
    const node = makeNode('Lbl', w || 100, h || fontSize + 8, parent);
    const lbl = node.addComponent(Label);
    applyRoundedFont(lbl);
    lbl.string = text;
    lbl.fontSize = fontSize;
    lbl.lineHeight = Math.round(fontSize * 1.38);
    lbl.color = hexColor(colorHex);
    lbl.horizontalAlign = align;
    lbl.verticalAlign = VerticalTextAlignment.CENTER;
    if (wrap && w > 0) {
        lbl.enableWrapText = true;
        lbl.overflow = Label.Overflow.RESIZE_HEIGHT;
    } else if (w > 0 && h > 0) {
        lbl.enableWrapText = false;
        lbl.overflow = Label.Overflow.SHRINK;
    }
    if (outlineHex) {
        setLabelOutline(lbl, outlineHex, outlineWidth);
    }
    // Cocos 3.8.8 guard: re-apply explicit contentSize after Label/font setup so width never collapses to 100px
    const ui = node.getComponent(UITransform);
    if (ui && (w > 0 || h > 0)) {
        ui.setContentSize(w || 100, h || fontSize + 8);
    }
    return lbl;
}

export function destroyChildren(node: Node): void {
    const children = [...node.children];
    for (const child of children) {
        child.removeFromParent();
        if (child.isValid) child.destroy();
    }
}

export function makeButton(
    parent: Node,
    w: number,
    h: number,
    text: string,
    style: BtnStyle = 'prime',
    fontSize = 13,
    onClick?: () => void
): { node: Node; btn: Button; label: Label; setStyle: (s: BtnStyle, disabled?: boolean, keepClickable?: boolean) => void } {
    const node = makeNode('Btn', w, h, parent);
    const sp = node.addComponent(Sprite);
    sp.sizeMode = Sprite.SizeMode.CUSTOM;
    sp.type = Sprite.Type.SLICED;

    const palette: Record<BtnStyle, { res: string; txt: string; outline: string }> = {
        prime: { res: UIArt.BTN_BAR_GOLD_V2, txt: '#FFFDF7', outline: '#6E3C0C' },
        leaf: { res: UIArt.BTN_PILL_GREEN_V2, txt: '#FFFDF7', outline: '#244C1E' },
        water: { res: UIArt.BTN_PILL_BLUE_V2, txt: '#FFFDF7', outline: '#1B445E' },
        ghost: { res: UIArt.BTN_PILL_WOOD_V2, txt: '#FFFDF7', outline: '#4E2C12' },
        danger: { res: UIArt.BTN_PILL_RED_V2, txt: '#FFFDF7', outline: '#6B1F16' },
    };

    const label = makeLabel(node, text, fontSize, palette[style].txt, w - 12, h - 6, HorizontalTextAlignment.CENTER);
    label.node.setPosition(0, 1, 0);

    const btn = node.addComponent(Button);
    btn.transition = Button.Transition.SCALE;
    btn.zoomScale = 0.94;

    const apply = (s: BtnStyle, disabled = false, keepClickable = false) => {
        const p = palette[s];
        loadSprite(sp, p.res, true);
        sp.color = disabled ? hexColor('#C8BEB0', 225) : new Color(255, 255, 255, 255);
        label.color = hexColor(disabled ? '#7A6C5E' : p.txt);
        const ol = label.node.getComponent(LabelOutline);
        if (!disabled && p.outline) {
            setLabelOutline(label, p.outline, 1.5);
        } else if (ol) {
            ol.enabled = false;
        }
        btn.interactable = keepClickable ? true : !disabled;
    };

    apply(style, false);

    if (onClick) {
        node.on(Button.EventType.CLICK, onClick);
    }

    return { node, btn, label, setStyle: apply };
}

export function makeRoundWoodButton(
    parent: Node,
    size: number,
    text: string,
    fontSize = 15,
    onClick?: () => void,
    artRes: string = UIArt.BTN_ROUND_WOOD_V2
): { node: Node; btn: Button; label: Label; sprite: Sprite } {
    const node = makeNode('RoundWoodBtn', size, size, parent);
    const sprite = applyPanelSprite(node, artRes, false);
    sprite.trim = false;
    const label = makeLabel(node, text, fontSize, '#FFFDF5', size - 8, size - 8, HorizontalTextAlignment.CENTER, false, '#462A15', 1.7);
    label.node.setPosition(0, 1, 0);
    label.node.active = text.length > 0;
    const btn = node.addComponent(Button);
    btn.transition = Button.Transition.SCALE;
    btn.zoomScale = 0.92;
    if (onClick) node.on(Button.EventType.CLICK, onClick);
    return { node, btn, label, sprite };
}

export function makeOrbButton(
    parent: Node,
    size: number,
    orbRes: string,
    text: string,
    outlineHex: string,
    onClick?: () => void
): { node: Node; btn: Button; label: Label } {
    const hasText = text.length > 0;
    const node = makeNode('OrbBtn', size, hasText ? size + 10 : size, parent);
    const orbNode = makeNode('Orb', size, size, node);
    orbNode.setPosition(0, hasText ? 4 : 0, 0);
    applyPanelSprite(orbNode, orbRes, false);
    const label = makeLabel(node, text, 14, '#FFFDF7', size + 10, 22, HorizontalTextAlignment.CENTER, false, outlineHex, 2.0);
    label.node.setPosition(0, -size / 2 + 8, 0);
    label.node.active = hasText;
    const btn = node.addComponent(Button);
    btn.transition = Button.Transition.SCALE;
    btn.zoomScale = 0.92;
    if (onClick) node.on(Button.EventType.CLICK, onClick);
    return { node, btn, label };
}

export function makeScrollView(parent: Node, w: number, h: number, spacing = 8, padding = 8): { root: Node; scroll: ScrollView; content: Node } {
    const root = makeNode('ScrollView', w, h, parent);
    const sv = root.addComponent(ScrollView);
    sv.horizontal = false;
    sv.vertical = true;
    sv.inertia = true;
    sv.brake = 0.75;

    const view = makeNode('View', w, h, root);
    const mask = view.addComponent(Mask);
    mask.type = Mask.Type.GRAPHICS_RECT;

    const content = makeNode('Content', w, h, view);
    const cui = content.getComponent(UITransform)!;
    cui.setAnchorPoint(0.5, 1);
    content.setPosition(0, h / 2, 0);

    const layout = content.addComponent(Layout);
    layout.type = Layout.Type.VERTICAL;
    layout.resizeMode = Layout.ResizeMode.CONTAINER;
    layout.spacingY = spacing;
    layout.paddingTop = padding;
    layout.paddingBottom = padding;
    layout.paddingLeft = padding;
    layout.paddingRight = padding;

    sv.content = content;
    return { root, scroll: sv, content };
}

export function makeHorizontalScrollView(
    parent: Node,
    w: number,
    h: number,
    spacing = 4,
    padding = 4
): { root: Node; scroll: ScrollView; content: Node } {
    const root = makeNode('HScrollView', w, h, parent);
    const sv = root.addComponent(ScrollView);
    sv.horizontal = true;
    sv.vertical = false;
    sv.inertia = true;
    sv.elastic = true;
    sv.brake = 0.72;

    const view = makeNode('View', w, h, root);
    const mask = view.addComponent(Mask);
    mask.type = Mask.Type.GRAPHICS_RECT;

    const content = makeNode('Content', w, h, view);
    const cui = content.getComponent(UITransform)!;
    cui.setAnchorPoint(0, 0.5);
    content.setPosition(-w / 2, 0, 0);

    const layout = content.addComponent(Layout);
    layout.type = Layout.Type.HORIZONTAL;
    layout.resizeMode = Layout.ResizeMode.CONTAINER;
    layout.spacingX = spacing;
    layout.paddingLeft = padding;
    layout.paddingRight = padding;
    layout.paddingTop = 0;
    layout.paddingBottom = 0;
    layout.verticalDirection = Layout.VerticalDirection.TOP_TO_BOTTOM;

    sv.content = content;
    return { root, scroll: sv, content };
}

export function makeProgressBar(parent: Node, w: number, h: number, fillHex: string, bgHex = '#4A3520'): { root: Node; setProgress: (ratio: number, newFillHex?: string) => void } {
    const root = makeNode('ProgressBar', w, h, parent);
    const g = root.addComponent(Graphics);
    let curFill = fillHex;
    let curRatio = 0;

    const redraw = () => {
        g.clear();
        const x = -w / 2;
        const y = -h / 2;
        g.fillColor = hexColor(bgHex, 200);
        g.roundRect(x, y, w, h, h / 2);
        g.fill();
        const r = Math.max(0, Math.min(1, curRatio));
        if (r > 0.01) {
            const fw = Math.max(h, w * r);
            g.fillColor = hexColor(curFill);
            g.roundRect(x, y, fw, h, h / 2);
            g.fill();
        }
    };

    const setProgress = (ratio: number, newFillHex?: string) => {
        if (newFillHex) curFill = newFillHex;
        curRatio = ratio;
        redraw();
    };
    redraw();
    return { root, setProgress };
}

export function addBlocker(node: Node): void {
    node.addComponent(BlockInputEvents);
}

export function stretchFull(node: Node): void {
    const w = node.addComponent(Widget);
    w.isAlignTop = true;
    w.isAlignBottom = true;
    w.isAlignLeft = true;
    w.isAlignRight = true;
    w.top = 0;
    w.bottom = 0;
    w.left = 0;
    w.right = 0;
}
