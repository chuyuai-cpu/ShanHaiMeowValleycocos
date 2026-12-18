import { Graphics, Node, UITransform } from 'cc';
import { hexColor, makeNode } from './UIHelper';

interface CloudItem {
    x: number;
    y: number;
    w: number;
    speed: number;
}

interface WeatherParticle {
    x: number;
    y: number;
    vx: number;
    vy: number;
    size: number;
    alpha: number;
}

export class ValleyBackground {
    readonly root: Node;
    private skyG: Graphics;
    private fxG: Graphics;
    private w: number;
    private h: number;
    private weather = 'sunny';
    private clouds: CloudItem[] = [];
    private particles: WeatherParticle[] = [];

    constructor(parent: Node, w: number, h: number) {
        this.w = w;
        this.h = h;
        this.root = makeNode('ValleyBG', w, h, parent);

        const skyNode = makeNode('Sky', w, h, this.root);
        this.skyG = skyNode.addComponent(Graphics);

        const fxNode = makeNode('WeatherFX', w, h, this.root);
        this.fxG = fxNode.addComponent(Graphics);

        for (let i = 0; i < 5; i++) {
            this.clouds.push({
                x: -w / 2 + (i * w) / 4,
                y: h / 2 - 120 - (i % 3) * 48,
                w: 84 + (i % 3) * 26,
                speed: 7 + (i % 3) * 3,
            });
        }
        for (let i = 0; i < 24; i++) {
            this.particles.push({
                x: (Math.random() - 0.5) * w,
                y: (Math.random() - 0.5) * h,
                vx: 0,
                vy: 0,
                size: 2 + Math.random() * 2.5,
                alpha: 60 + Math.random() * 90,
            });
        }
        this.setWeather('sunny');
    }

    resize(w: number, h: number): void {
        if (Math.abs(this.w - w) < 1 && Math.abs(this.h - h) < 1) return;
        this.w = w;
        this.h = h;
        this.root.getComponent(UITransform)?.setContentSize(w, h);
        this.drawStaticScene();
    }

    setWeather(weather: string): void {
        this.weather = weather || 'sunny';
        for (const p of this.particles) {
            if (this.weather === 'rainy') {
                p.vx = -32 - Math.random() * 16;
                p.vy = -260 - Math.random() * 110;
            } else if (this.weather === 'cloudy') {
                p.vx = 14 + Math.random() * 12;
                p.vy = -4 + Math.random() * 8;
            } else {
                p.vx = (Math.random() - 0.5) * 14;
                p.vy = 10 + Math.random() * 14;
            }
        }
        this.drawStaticScene();
    }

    private drawStaticScene(): void {
        const g = this.skyG;
        const w = this.w;
        const h = this.h;
        g.clear();

        const skyTop = this.weather === 'rainy' ? '#CBD9E6' : (this.weather === 'cloudy' ? '#DCE6EC' : '#FBEFD7');
        const skyMid = this.weather === 'rainy' ? '#DDE7EE' : (this.weather === 'cloudy' ? '#ECEFEA' : '#FAF2E2');
        const hillFar = this.weather === 'rainy' ? '#9AB1BA' : (this.weather === 'cloudy' ? '#AFC1B8' : '#C9D9BA');
        const hillNear = this.weather === 'rainy' ? '#86A39B' : (this.weather === 'cloudy' ? '#9AB49E' : '#B4CCA0');
        const groundCol = this.weather === 'rainy' ? '#E4DFD0' : '#F3E7CE';

        g.fillColor = hexColor(skyMid);
        g.rect(-w / 2, -h / 2, w, h);
        g.fill();

        g.fillColor = hexColor(skyTop);
        g.rect(-w / 2, h * 0.08, w, h * 0.42);
        g.fill();

        if (this.weather === 'sunny') {
            g.fillColor = hexColor('#FFE9A8', 115);
            g.circle(w * 0.28, h * 0.34, 88);
            g.fill();
            g.fillColor = hexColor('#FFF4CC', 165);
            g.circle(w * 0.28, h * 0.34, 52);
            g.fill();
        }

        // Far misty mountains
        g.fillColor = hexColor(hillFar, 160);
        g.moveTo(-w / 2, h * 0.14);
        g.quadraticCurveTo(-w * 0.22, h * 0.28, 0, h * 0.18);
        g.quadraticCurveTo(w * 0.24, h * 0.29, w / 2, h * 0.16);
        g.lineTo(w / 2, -h / 2);
        g.lineTo(-w / 2, -h / 2);
        g.close();
        g.fill();

        // Near rolling hills
        g.fillColor = hexColor(hillNear, 190);
        g.moveTo(-w / 2, h * 0.09);
        g.quadraticCurveTo(-w * 0.15, h * 0.18, w * 0.08, h * 0.10);
        g.quadraticCurveTo(w * 0.32, h * 0.17, w / 2, h * 0.08);
        g.lineTo(w / 2, -h / 2);
        g.lineTo(-w / 2, -h / 2);
        g.close();
        g.fill();

        // Warm meadow courtyard base
        g.fillColor = hexColor(groundCol);
        g.rect(-w / 2, -h / 2, w, h * 0.56);
        g.fill();
    }

    tick(dt: number): void {
        const g = this.fxG;
        const w = this.w;
        const h = this.h;
        g.clear();

        // Soft drifting clouds
        const cloudAlpha = this.weather === 'rainy' ? 120 : 175;
        g.fillColor = hexColor('#FFFDF8', cloudAlpha);
        for (const c of this.clouds) {
            c.x += c.speed * dt;
            if (c.x - c.w > w / 2) c.x = -w / 2 - c.w;
            g.roundRect(c.x - c.w / 2, c.y - 12, c.w, 24, 12);
            g.fill();
            g.circle(c.x - c.w * 0.16, c.y + 8, 16);
            g.fill();
            g.circle(c.x + c.w * 0.14, c.y + 6, 13);
            g.fill();
        }

        // Gentle weather atmosphere particles
        for (const p of this.particles) {
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            if (p.y < -h / 2) p.y = h / 2;
            if (p.y > h / 2) p.y = -h / 2;
            if (p.x < -w / 2) p.x = w / 2;
            if (p.x > w / 2) p.x = -w / 2;

            if (this.weather === 'rainy') {
                g.strokeColor = hexColor('#8CBBD9', Math.round(p.alpha + 40));
                g.lineWidth = 1.6;
                g.moveTo(p.x, p.y);
                g.lineTo(p.x - 4, p.y - 14);
                g.stroke();
            } else if (this.weather === 'cloudy') {
                g.fillColor = hexColor('#FFFFFF', Math.round(p.alpha * 0.6));
                g.circle(p.x, p.y, p.size * 1.4);
                g.fill();
            } else {
                g.fillColor = hexColor('#FFE799', Math.round(p.alpha));
                g.circle(p.x, p.y, p.size);
                g.fill();
            }
        }
    }
}
