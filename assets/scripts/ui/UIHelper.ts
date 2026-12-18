import {
    BlockInputEvents,
    Button,
    Color,
    Graphics,
    HorizontalTextAlignment,
    Label,
    Layout,
    Layers,
    Mask,
    Node,
    resources,
    ScrollView,
    Sprite,
    SpriteFrame,
    UITransform,
    VerticalTextAlignment,
    Widget,
} from 'cc';

export const UITheme = {
    COL_BG: '#FAF2E2',
    COL_BG_DARK: '#EADBC0',
    COL_PANEL: '#FFF9EE',
    COL_CARD: '#FFFDF8',
    COL_CARD_LOCKED: '#EFE5D4',
    COL_WOOD: '#93623A',
    COL_WOOD_DARK: '#5E381B',
    COL_INK: '#422916',
    COL_INKS: '#825F41',
    COL_PERSIM: '#E87A48',
    COL_PERSIM_DARK: '#B35126',
    COL_LEAF: '#5FB365',
    COL_LEAF_DARK: '#3B7D40',
    COL_WATER: '#4C9EC4',
    COL_WATER_DARK: '#2D6C8A',
    COL_GOLD: '#E9A825',
    COL_BAD: '#CE5746',
    COL_CREAM: '#FFF6E5',
    COL_SAGE_SOFT: '#E9F3E2',
    COL_SKY_SOFT: '#E7F3F8',
};

const spriteCache = new Map<string, SpriteFrame>();
const latestSpriteReq = new WeakMap<Sprite, string>();

export function hexColor(hex: string, alpha = 255): Color {
    const clean = hex.replace('#', '');
    const r = parseInt(clean.slice(0, 2), 16) || 0;
    const g = parseInt(clean.slice(2, 4), 16) || 0;
    const b = parseInt(clean.slice(4, 6), 16) || 0;
    const a = clean.length >= 8 ? parseInt(clean.slice(6, 8), 16) : alpha;
    return new Color(r, g, b, a);
}

export function loadSprite(sprite: Sprite, resPath: string): void {
    sprite.sizeMode = Sprite.SizeMode.CUSTOM;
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
            sprite.spriteFrame = sf;
        }
    });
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
    borderHex = '#8C5A2B',
    radius = 10,
    borderWidth = 2,
    shadowDepth = 0
): Graphics {
    let g = node.getComponent(Graphics);
    if (!g) g = node.addComponent(Graphics);
    g.clear();
    const x = -w / 2;
    const y = -h / 2;
    if (shadowDepth > 0) {
        g.fillColor = hexColor(borderHex, 200);
        g.roundRect(x, y - shadowDepth, w, h, radius);
        g.fill();
    }
    g.fillColor = hexColor(bgHex);
    g.roundRect(x, y, w, h, radius);
    g.fill();
    if (borderWidth > 0) {
        g.strokeColor = hexColor(borderHex);
        g.lineWidth = borderWidth;
        g.roundRect(x, y, w, h, radius);
        g.stroke();
    }
    return g;
}

export function makeLabel(
    parent: Node,
    text: string,
    fontSize = 14,
    colorHex = UITheme.COL_INK,
    w = 0,
    h = 0,
    align: HorizontalTextAlignment = HorizontalTextAlignment.LEFT,
    wrap = false
): Label {
    const node = makeNode('Lbl', w || 100, h || fontSize + 8, parent);
    const lbl = node.addComponent(Label);
    lbl.string = text;
    lbl.fontSize = fontSize;
    lbl.lineHeight = Math.round(fontSize * 1.32);
    lbl.color = hexColor(colorHex);
    lbl.horizontalAlign = align;
    lbl.verticalAlign = VerticalTextAlignment.CENTER;
    if (wrap && w > 0) {
        lbl.overflow = Label.Overflow.RESIZE_HEIGHT;
    } else if (w > 0 && h > 0) {
        lbl.overflow = Label.Overflow.SHRINK;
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
    style: 'prime' | 'leaf' | 'water' | 'ghost' | 'danger' = 'prime',
    fontSize = 13,
    onClick?: () => void
): { node: Node; btn: Button; label: Label; setStyle: (s: 'prime' | 'leaf' | 'water' | 'ghost' | 'danger', disabled?: boolean, keepClickable?: boolean) => void } {
    const node = makeNode('Btn', w, h, parent);
    const palette = {
        prime: { bg: UITheme.COL_PERSIM, border: UITheme.COL_PERSIM_DARK, txt: '#FFFFFF' },
        leaf: { bg: UITheme.COL_LEAF, border: UITheme.COL_LEAF_DARK, txt: '#FFFFFF' },
        water: { bg: UITheme.COL_WATER, border: UITheme.COL_WATER_DARK, txt: '#FFFFFF' },
        ghost: { bg: UITheme.COL_CREAM, border: UITheme.COL_WOOD, txt: UITheme.COL_INK },
        danger: { bg: UITheme.COL_BAD, border: '#7A251A', txt: '#FFFFFF' },
    };

    const apply = (s: 'prime' | 'leaf' | 'water' | 'ghost' | 'danger', disabled = false, keepClickable = false) => {
        const p = palette[s];
        drawBox(node, w, h, disabled ? '#D8CBB8' : p.bg, disabled ? '#9E8E7A' : p.border, 8, 2, disabled ? 0 : 2);
        label.color = hexColor(disabled ? '#7A6E60' : p.txt);
        btn.interactable = keepClickable ? true : !disabled;
    };

    const label = makeLabel(node, text, fontSize, palette[style].txt, w - 10, h - 4, HorizontalTextAlignment.CENTER);
    const btn = node.addComponent(Button);
    btn.transition = Button.Transition.SCALE;
    btn.zoomScale = 0.95;
    apply(style, false);

    if (onClick) {
        node.on(Button.EventType.CLICK, onClick);
    }

    return { node, btn, label, setStyle: apply };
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

export function makeProgressBar(parent: Node, w: number, h: number, fillHex: string, bgHex = '#4A3520'): { root: Node; setProgress: (ratio: number, newFillHex?: string) => void } {
    const root = makeNode('ProgressBar', w, h, parent);
    const g = root.addComponent(Graphics);
    let curFill = fillHex;
    let curRatio = 0;

    const redraw = () => {
        g.clear();
        const x = -w / 2;
        const y = -h / 2;
        g.fillColor = hexColor(bgHex, 180);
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
