import { AudioClip, AudioSource, director, Game, game, Input, input, Node, resources } from 'cc';

type WaveType = OscillatorType | 'noise';

const COZY_BGM_NOTES = [261.63, 329.63, 392.0, 440.0, 523.25, 392.0, 329.63, 293.66, 392.0, 440.0, 587.33, 523.25];

class AudioManagerImpl {
    enabled = true;
    bgmEnabled = true;
    private ctx: AudioContext | null = null;
    private masterFilter: BiquadFilterNode | null = null;
    private noiseBuffer: AudioBuffer | null = null;
    private bgmTimer: ReturnType<typeof setInterval> | null = null;
    private bgmStep = 0;
    private bgmSources: Record<string, AudioSource> = {};
    private bgmNodes: Record<string, Node> = {};
    private bgmClips: Record<string, AudioClip> = {};
    private bgmLoadingMap: Record<string, boolean> = {};
    private bgmLoadFailedMap: Record<string, boolean> = {};
    private currentBgmKey: 'loading' | 'pastoral' | 'town' = 'loading';
    private lifecycleBound = false;

    private bgmResourcePath(key: 'loading' | 'pastoral' | 'town'): string {
        if (key === 'loading') return 'audio/bgm_loading';
        return key === 'town' ? 'audio/bgm_town' : 'audio/bgm_pastoral';
    }

    private pauseAllBgm(): void {
        Object.values(this.bgmSources).forEach((s) => {
            if (s && s.isValid && s.playing) s.pause();
        });
    }

    private stopOtherBgm(activeKey: string): void {
        Object.entries(this.bgmSources).forEach(([k, s]) => {
            if (k !== activeKey && s && s.isValid) {
                s.volume = 0;
                try { s.stop(); } catch {}
                try { s.currentTime = 0; } catch {}
            }
        });
    }

    playLoadingBgm(): void {
        this.currentBgmKey = 'loading';
        this.stopOtherBgm('loading');
        if (this.enabled && this.bgmEnabled) {
            this.startBgm();
        }
    }

    setRegion(region: string): void {
        const nextKey: 'pastoral' | 'town' = region === 'town' ? 'town' : 'pastoral';
        if (nextKey === this.currentBgmKey) {
            if (this.enabled && this.bgmEnabled) this.startBgm();
            return;
        }
        this.currentBgmKey = nextKey;
        this.stopOtherBgm(nextKey);
        if (this.enabled && this.bgmEnabled) {
            this.startBgm();
        }
    }

    private bindLifecycle(): void {
        if (this.lifecycleBound) return;
        this.lifecycleBound = true;
        const wake = () => {
            if (!this.enabled) return;
            const c = this.ensureCtx();
            if (c && c.state === 'suspended') {
                c.resume().catch(() => {});
            }
            if (this.bgmEnabled) {
                this.startBgm();
            }
        };
        input.on(Input.EventType.TOUCH_START, wake, this);
        game.on(Game.EVENT_SHOW, wake, this);
        game.on(Game.EVENT_HIDE, () => {
            this.stopBgmLoop();
            this.pauseAllBgm();
            this.ctx?.suspend().catch(() => {});
        }, this);
    }

    private ensureCtx(): AudioContext | null {
        if (!this.enabled) return null;
        this.bindLifecycle();
        if (!this.ctx) {
            const g = globalThis as unknown as {
                AudioContext?: typeof AudioContext;
                webkitAudioContext?: typeof AudioContext;
                wx?: { createWebAudioContext?: () => AudioContext };
            };
            const Ctor = (typeof window !== 'undefined' && (g.AudioContext || g.webkitAudioContext)) || null;
            try {
                if (Ctor) {
                    this.ctx = new Ctor();
                } else if (g.wx && typeof g.wx.createWebAudioContext === 'function') {
                    this.ctx = g.wx.createWebAudioContext();
                } else {
                    return null;
                }
                this.masterFilter = this.ctx.createBiquadFilter();
                this.masterFilter.type = 'lowpass';
                this.masterFilter.frequency.value = 2600;
                this.masterFilter.Q.value = 0.7;
                this.masterFilter.connect(this.ctx.destination);
            } catch {
                return null;
            }
        }
        if (this.ctx.state === 'suspended') {
            this.ctx.resume().catch(() => {});
        }
        if (this.bgmEnabled) {
            this.startBgm();
        }
        return this.ctx;
    }

    destroy(): void {
        this.stopBgmLoop();
        Object.values(this.bgmSources).forEach((s) => {
            if (s && s.isValid) s.stop();
        });
        this.bgmSources = {};
        Object.values(this.bgmNodes).forEach((n) => {
            if (n && n.isValid) n.destroy();
        });
        this.bgmNodes = {};
        input.off(Input.EventType.TOUCH_START);
        if (this.ctx) {
            this.ctx.close().catch(() => {});
            this.ctx = null;
        }
        this.masterFilter = null;
        this.lifecycleBound = false;
    }

    setEnabled(v: boolean): void {
        this.enabled = v;
        if (!v) {
            this.stopBgmLoop();
            this.pauseAllBgm();
        } else if (this.bgmEnabled) {
            this.startBgm();
        }
    }

    setBgmEnabled(v: boolean): void {
        this.bgmEnabled = v;
        if (!v) {
            this.stopBgmLoop();
            this.pauseAllBgm();
        } else if (this.enabled) {
            this.ensureCtx();
            this.startBgm();
        }
    }

    private ensureBgmSource(key: string): AudioSource | null {
        const existing = this.bgmSources[key];
        if (existing && existing.isValid) return existing;
        const scene = director.getScene();
        if (!scene) return null;
        const node = new Node(`BgmPlayer_${key}`);
        scene.addChild(node);
        director.addPersistRootNode(node);
        const src = node.addComponent(AudioSource);
        src.loop = true;
        src.volume = 0.42;
        src.playOnAwake = false;
        this.bgmNodes[key] = node;
        this.bgmSources[key] = src;
        return src;
    }

    private startBgm(): void {
        if (!this.enabled || !this.bgmEnabled) return;
        const key = this.currentBgmKey;
        const cached = this.bgmClips[key];
        if (cached && cached.isValid) {
            this.stopBgmLoop();
            this.stopOtherBgm(key);
            const src = this.ensureBgmSource(key);
            if (src) {
                if (src.clip !== cached) {
                    src.clip = cached;
                }
                src.loop = true;
                src.volume = 0.42;
                if (!src.playing) src.play();
            }
            return;
        }
        if (this.bgmLoadFailedMap[key]) {
            this.startBgmLoop();
            return;
        }
        if (this.bgmLoadingMap[key]) return;
        this.bgmLoadingMap[key] = true;
        resources.load(this.bgmResourcePath(key), AudioClip, (err, clip) => {
            this.bgmLoadingMap[key] = false;
            if (err || !clip) {
                this.bgmLoadFailedMap[key] = true;
                if (key === this.currentBgmKey && this.enabled && this.bgmEnabled) this.startBgmLoop();
                return;
            }
            this.bgmClips[key] = clip;
            if (key !== this.currentBgmKey) return;
            this.stopBgmLoop();
            this.stopOtherBgm(key);
            if (!this.enabled || !this.bgmEnabled) return;
            const src = this.ensureBgmSource(key);
            if (src) {
                src.clip = clip;
                src.loop = true;
                src.volume = 0.42;
                src.play();
            }
        });
    }

    private startBgmLoop(): void {
        if (this.bgmTimer || typeof setInterval === 'undefined') return;
        this.bgmTimer = setInterval(() => {
            if (!this.enabled || !this.bgmEnabled || !this.ctx || this.ctx.state !== 'running') return;
            const freq = COZY_BGM_NOTES[this.bgmStep % COZY_BGM_NOTES.length];
            this.bgmStep++;
            this.queueTone(freq, 0.72, 'sine', 0.045, 0.0, 0.0);
            if (this.bgmStep % 4 === 1) {
                this.queueTone(freq * 0.5, 0.95, 'triangle', 0.03, 0.02, 0.0);
            }
        }, 880);
    }

    private stopBgmLoop(): void {
        if (this.bgmTimer) {
            clearInterval(this.bgmTimer);
            this.bgmTimer = null;
        }
    }

    private queueTone(freq: number, dur: number, wave: WaveType = 'sine', vol = 0.2, delay = 0.0, slide = 0.0): void {
        const ctx = this.ensureCtx();
        if (!ctx) return;
        const dest: AudioNode = this.masterFilter || ctx.destination;
        const now = ctx.currentTime + delay;
        const gain = ctx.createGain();
        const peak = Math.max(0.001, vol * 0.32);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(peak, now + Math.min(0.018, dur * 0.25));
        gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
        gain.connect(dest);

        if (wave === 'noise') {
            if (!this.noiseBuffer) {
                const len = Math.floor(ctx.sampleRate * 0.3);
                const buf = ctx.createBuffer(1, len, ctx.sampleRate);
                const data = buf.getChannelData(0);
                for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * 0.6;
                this.noiseBuffer = buf;
            }
            const src = ctx.createBufferSource();
            src.buffer = this.noiseBuffer;
            src.connect(gain);
            src.start(now);
            src.stop(now + dur);
            return;
        }

        const osc = ctx.createOscillator();
        osc.type = wave;
        const startFreq = Math.max(40, freq);
        const endFreq = Math.max(40, freq + slide);
        osc.frequency.setValueAtTime(startFreq, now);
        if (slide !== 0) {
            osc.frequency.exponentialRampToValueAtTime(endFreq, now + dur);
        }
        osc.connect(gain);
        osc.start(now);
        osc.stop(now + dur);
    }

    // Soft kalimba/wooden pluck for planting seeds
    playPlant(): void {
        this.queueTone(392, 0.14, 'triangle', 0.20);
        this.queueTone(523.25, 0.15, 'sine', 0.14, 0.045);
    }

    // Gentle water droplet & mist splash
    playWater(): void {
        this.queueTone(380, 0.16, 'noise', 0.06, 0.0, -140);
        this.queueTone(587.33, 0.12, 'sine', 0.12, 0.02, 180);
        this.queueTone(880, 0.10, 'sine', 0.08, 0.07, 120);
    }

    // Warm pentatonic harvest chime (C5-E5-G5-C6)
    playHarvest(): void {
        const freqs = [523.25, 659.25, 783.99, 1046.5];
        freqs.forEach((f, i) => this.queueTone(f, 0.18, 'sine', 0.16, i * 0.05));
    }

    // Soft ceramic coin chime (replaces harsh square wave)
    playSell(): void {
        this.queueTone(783.99, 0.12, 'sine', 0.14);
        this.queueTone(1046.5, 0.18, 'triangle', 0.15, 0.06);
        this.queueTone(1318.5, 0.22, 'sine', 0.11, 0.12);
    }

    // Warm wooden marimba tap for buying/upgrading
    playBuy(): void {
        this.queueTone(329.63, 0.14, 'triangle', 0.18);
        this.queueTone(440.0, 0.14, 'sine', 0.14, 0.06);
    }

    // Soothing bell for workshop completion
    playDone(): void {
        this.queueTone(880, 0.24, 'sine', 0.16);
        this.queueTone(1318.5, 0.30, 'sine', 0.11, 0.09);
    }

    // Cute soft animal chirp
    playChirp(): void {
        this.queueTone(780 + Math.random() * 200, 0.09, 'sine', 0.13, 0.0, 320);
        this.queueTone(1100, 0.07, 'sine', 0.09, 0.08, 220);
    }

    // Gentle ascending music-box arpeggio for level up
    playLevel(): void {
        const freqs = [523.25, 659.25, 783.99, 1046.5, 1318.5];
        freqs.forEach((f, i) => this.queueTone(f, 0.22, 'sine', 0.18, i * 0.08));
    }

    // Warm quest/story chime
    playQuest(): void {
        const freqs = [587.33, 783.99, 987.77, 1174.66];
        freqs.forEach((f, i) => this.queueTone(f, 0.18, 'triangle', 0.15, i * 0.07));
    }

    // Soft muted wooden thud (replaces harsh sawtooth)
    playError(): void {
        this.queueTone(220, 0.14, 'triangle', 0.14, 0.0, -45);
        this.queueTone(180, 0.14, 'sine', 0.10, 0.06, -30);
    }

    // Soft wooden UI click
    playClick(): void {
        this.queueTone(523.25, 0.055, 'sine', 0.08);
    }

    // Gentle sparkle when crop is ready
    playReady(): void {
        this.queueTone(1046.5, 0.14, 'sine', 0.08);
        this.queueTone(1318.5, 0.16, 'sine', 0.06, 0.06);
    }
}

export const AudioManager = new AudioManagerImpl();
