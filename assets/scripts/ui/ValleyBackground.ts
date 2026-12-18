import { Graphics, Node, Sprite, UITransform } from 'cc';
import { hexColor, loadSprite, makeNode } from './UIHelper';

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
    private bgNode: Node;
    private bgSprite: Sprite;
    private washG: Graphics;
    private fxG: Graphics;
    private w: number;
    private h: number;
    private region = 'dryland';
    private weather = 'sunny';
    private lastTex = '';
    private particles: WeatherParticle[] = [];

    constructor(parent: Node, w: number, h: number) {
        this.w = w;
        this.h = h;
        this.root = makeNode('ValleyBG', w, h, parent);

        this.bgNode = makeNode('PaintedBG', w, h, this.root);
        this.bgSprite = this.bgNode.addComponent(Sprite);
        this.bgSprite.sizeMode = Sprite.SizeMode.CUSTOM;

        const washNode = makeNode('AtmosphereWash', w, h, this.root);
        this.washG = washNode.addComponent(Graphics);

        const fxNode = makeNode('WeatherFX', w, h, this.root);
        this.fxG = fxNode.addComponent(Graphics);

        for (let i = 0; i < 22; i++) {
            this.particles.push({
                x: (Math.random() - 0.5) * w,
                y: (Math.random() - 0.5) * h,
                vx: 0,
                vy: 0,
                size: 1.8 + Math.random() * 2.4,
                alpha: 55 + Math.random() * 85,
            });
        }
        this.setRegionAndWeather('dryland', 'sunny');
    }

    resize(w: number, h: number): void {
        if (Math.abs(this.w - w) < 1 && Math.abs(this.h - h) < 1) return;
        this.w = w;
        this.h = h;
        this.root.getComponent(UITransform)?.setContentSize(w, h);
        this.bgNode.getComponent(UITransform)?.setContentSize(w, h);
        this.drawAtmosphereWash();
    }

    setWeather(weather: string): void {
        this.setRegionAndWeather(this.region, weather);
    }

    setRegionAndWeather(region: string, weather: string): void {
        this.region = region || 'dryland';
        this.weather = weather || 'sunny';

        let texPath = 'textures/ghibli/bg_valley_sunny';
        if (this.region === 'town') {
            texPath = 'textures/ghibli/bg_town';
        } else if (this.region === 'chengnan') {
            texPath = 'textures/ghibli/bg_chengnan';
        } else if (this.weather === 'rainy') {
            texPath = 'textures/ghibli/bg_valley_rainy';
        }

        if (texPath !== this.lastTex) {
            this.lastTex = texPath;
            loadSprite(this.bgSprite, texPath);
        }

        for (const p of this.particles) {
            if (this.weather === 'rainy') {
                p.vx = -38 - Math.random() * 18;
                p.vy = -270 - Math.random() * 120;
            } else if (this.weather === 'cloudy') {
                p.vx = 12 + Math.random() * 10;
                p.vy = -3 + Math.random() * 6;
            } else {
                p.vx = (Math.random() - 0.5) * 12;
                p.vy = 10 + Math.random() * 14;
            }
        }
        this.drawAtmosphereWash();
    }

    private drawAtmosphereWash(): void {
        const g = this.washG;
        const w = this.w;
        const h = this.h;
        g.clear();
        if (this.region === 'dryland' && this.weather === 'cloudy') {
            // Soft Marnie-style cool misty glaze on cloudy days
            g.fillColor = hexColor('#C8DCE4', 52);
            g.rect(-w / 2, -h / 2, w, h);
            g.fill();
        } else if (this.region === 'town') {
            // Subtle warm lantern readability glaze over central town area
            g.fillColor = hexColor('#FFF6E6', 36);
            g.rect(-w / 2, -h / 2, w, h);
            g.fill();
        }
    }

    tick(dt: number): void {
        const g = this.fxG;
        const w = this.w;
        const h = this.h;
        g.clear();

        for (const p of this.particles) {
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            if (p.y < -h / 2) p.y = h / 2;
            if (p.y > h / 2) p.y = -h / 2;
            if (p.x < -w / 2) p.x = w / 2;
            if (p.x > w / 2) p.x = -w / 2;

            if (this.weather === 'rainy') {
                g.strokeColor = hexColor('#DCEEF8', Math.round(p.alpha + 45));
                g.lineWidth = 1.4;
                g.moveTo(p.x, p.y);
                g.lineTo(p.x - 4, p.y - 16);
                g.stroke();
            } else if (this.weather === 'cloudy') {
                g.fillColor = hexColor('#FFFFFF', Math.round(p.alpha * 0.45));
                g.circle(p.x, p.y, p.size * 1.6);
                g.fill();
            } else {
                // Sunlit Ghibli meadow pollen motes
                g.fillColor = hexColor('#FFF4BF', Math.round(p.alpha * 1.15));
                g.circle(p.x, p.y, p.size);
                g.fill();
            }
        }
    }
}
