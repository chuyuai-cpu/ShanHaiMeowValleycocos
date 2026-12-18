import { Graphics, HorizontalTextAlignment, Node, tween, UIOpacity, Vec3 } from 'cc';
import { drawBox, hexColor, makeLabel, makeNode, UITheme } from './UIHelper';

export class FXLayer {
    readonly root: Node;
    private bubbleLayer: Node;
    private w: number;
    private h: number;
    private live = 0;

    constructor(parent: Node, w: number, h: number) {
        this.w = w;
        this.h = h;
        this.root = makeNode('FXLayer', w, h, parent);
        this.bubbleLayer = makeNode('SpeechBubbles', w, h, this.root);
    }

    resize(w: number, h: number): void {
        this.w = w;
        this.h = h;
    }

    spawnBurst(worldPos: Vec3, colorHex: string, count = 8): void {
        const avail = Math.max(0, 64 - this.live);
        const nCount = Math.min(avail, Math.max(3, Math.min(16, count)));
        if (nCount <= 0) return;
        for (let i = 0; i < nCount; i++) {
            this.live++;
            const p = makeNode('Petal', 10, 10, this.root);
            p.setWorldPosition(worldPos);
            const g = p.addComponent(Graphics);
            g.fillColor = hexColor(colorHex || '#8BCF63', 230);
            g.circle(0, 0, 4 + (i % 3));
            g.fill();

            const angle = (Math.PI * 2 * i) / nCount + (Math.random() - 0.5) * 0.4;
            const dist = 28 + Math.random() * 34;
            const dx = Math.cos(angle) * dist;
            const dy = Math.sin(angle) * dist + 14;
            const op = p.addComponent(UIOpacity);
            op.opacity = 255;

            tween(p)
                .to(0.45, { position: p.position.clone().add(new Vec3(dx, dy, 0)), scale: new Vec3(0.4, 0.4, 1) }, { easing: 'quadOut' })
                .start();
            tween(op)
                .delay(0.15)
                .to(0.32, { opacity: 0 })
                .call(() => {
                    this.live = Math.max(0, this.live - 1);
                    if (p.isValid) p.destroy();
                })
                .start();
        }
    }

    spawnFlyCoins(fromWorldPos: Vec3, toWorldPos: Vec3, count = 4): void {
        const avail = Math.max(0, 64 - this.live);
        const nCount = Math.min(avail, Math.max(1, Math.min(8, count)));
        if (nCount <= 0) return;
        for (let i = 0; i < nCount; i++) {
            this.live++;
            const coin = makeNode('FlyCoin', 16, 16, this.root);
            const offset = new Vec3((Math.random() - 0.5) * 28, (Math.random() - 0.5) * 16, 0);
            coin.setWorldPosition(fromWorldPos.clone().add(offset));
            const g = coin.addComponent(Graphics);
            g.fillColor = hexColor('#F7C844');
            g.circle(0, 0, 7);
            g.fill();
            g.strokeColor = hexColor('#B57614');
            g.lineWidth = 1.5;
            g.circle(0, 0, 7);
            g.stroke();

            const delay = i * 0.06;
            const op = coin.addComponent(UIOpacity);
            tween(coin)
                .delay(delay)
                .to(0.48, { worldPosition: toWorldPos.clone(), scale: new Vec3(0.65, 0.65, 1) }, { easing: 'cubicIn' })
                .start();
            tween(op)
                .delay(delay + 0.35)
                .to(0.15, { opacity: 0 })
                .call(() => {
                    this.live = Math.max(0, this.live - 1);
                    if (coin.isValid) coin.destroy();
                })
                .start();
        }
    }

    spawnConfetti(count = 24): void {
        const palette = ['#F5A962', '#8CD97A', '#73C2E6', '#F28CA8', '#FFE066'];
        const avail = Math.max(0, 64 - this.live);
        const nCount = Math.min(avail, Math.max(8, Math.min(36, count)));
        if (nCount <= 0) return;
        for (let i = 0; i < nCount; i++) {
            this.live++;
            const cf = makeNode('Confetti', 8, 12, this.root);
            const startX = (Math.random() - 0.5) * Math.max(200, this.w - 160);
            const startY = this.h * 0.25 + Math.random() * this.h * 0.12;
            cf.setPosition(startX, startY, 0);
            const g = cf.addComponent(Graphics);
            g.fillColor = hexColor(palette[i % palette.length], 235);
            g.roundRect(-4, -5, 8, 10, 2);
            g.fill();

            const driftX = (Math.random() - 0.5) * 140;
            const dropY = -(280 + Math.random() * 240);
            const dur = 1.1 + Math.random() * 0.6;
            const op = cf.addComponent(UIOpacity);
            tween(cf)
                .by(dur, { position: new Vec3(driftX, dropY, 0), angle: (Math.random() - 0.5) * 360 })
                .start();
            tween(op)
                .delay(dur * 0.65)
                .to(dur * 0.35, { opacity: 0 })
                .call(() => {
                    this.live = Math.max(0, this.live - 1);
                    if (cf.isValid) cf.destroy();
                })
                .start();
        }
    }

    showSpeechBubble(worldPos: Vec3, speaker: string, text: string): void {
        if (this.bubbleLayer.children.length >= 2) {
            const old = this.bubbleLayer.children[0];
            old.removeFromParent();
            if (old.isValid) old.destroy();
        }
        const msg = `${speaker}：${text}`;
        const bw = Math.min(540, Math.max(240, msg.length * 19 + 46));
        const multiLine = msg.length > 22;
        const bh = multiLine ? 76 : 52;
        const bNode = makeNode('Bubble', bw, bh, this.bubbleLayer);
        bNode.setWorldPosition(worldPos.clone().add(new Vec3(0, 56, 0)));
        const pos = bNode.position;
        const halfW = this.w / 2 - 20;
        const clampedX = Math.max(-halfW + bw / 2, Math.min(halfW - bw / 2, pos.x));
        bNode.setPosition(clampedX, pos.y, 0);

        drawBox(bNode, bw, bh, '#FFFDF5FA', '#7D512C', 16, 2.5, 2);
        const lbl = makeLabel(bNode, msg, 18, UITheme.COL_WOOD_DARK, bw - 30, bh - 10, HorizontalTextAlignment.CENTER, multiLine);
        lbl.node.setPosition(0, 0, 0);

        const op = bNode.addComponent(UIOpacity);
        op.opacity = 255;
        tween(bNode)
            .to(0.16, { scale: new Vec3(1.04, 1.04, 1) })
            .to(0.12, { scale: new Vec3(1, 1, 1) })
            .start();
        tween(op)
            .delay(3.0)
            .to(0.4, { opacity: 0 })
            .call(() => { if (bNode.isValid) bNode.destroy(); })
            .start();
    }
}
