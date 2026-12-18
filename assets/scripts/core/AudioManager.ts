type WaveType = OscillatorType | 'noise';

class AudioManagerImpl {
    enabled = true;
    private ctx: AudioContext | null = null;
    private noiseBuffer: AudioBuffer | null = null;

    private ensureCtx(): AudioContext | null {
        if (!this.enabled) return null;
        if (typeof window === 'undefined') return null;
        if (!this.ctx) {
            const Ctor = (window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext }).AudioContext
                || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
            if (!Ctor) return null;
            try {
                this.ctx = new Ctor();
            } catch {
                return null;
            }
        }
        if (this.ctx.state === 'suspended') {
            this.ctx.resume().catch(() => {});
        }
        return this.ctx;
    }

    setEnabled(v: boolean): void {
        this.enabled = v;
    }

    private queueTone(freq: number, dur: number, wave: WaveType = 'sine', vol = 0.2, delay = 0.0, slide = 0.0): void {
        const ctx = this.ensureCtx();
        if (!ctx) return;
        const now = ctx.currentTime + delay;
        const gain = ctx.createGain();
        const peak = Math.max(0.001, vol * 0.35);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(peak, now + Math.min(0.012, dur * 0.3));
        gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
        gain.connect(ctx.destination);

        if (wave === 'noise') {
            if (!this.noiseBuffer) {
                const len = Math.floor(ctx.sampleRate * 0.3);
                const buf = ctx.createBuffer(1, len, ctx.sampleRate);
                const data = buf.getChannelData(0);
                for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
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
            osc.frequency.linearRampToValueAtTime(endFreq, now + dur);
        }
        osc.connect(gain);
        osc.start(now);
        osc.stop(now + dur);
    }

    playPlant(): void {
        this.queueTone(320, 0.12, 'triangle', 0.22);
        this.queueTone(480, 0.10, 'sine', 0.14, 0.05);
    }

    playWater(): void {
        this.queueTone(420, 0.18, 'noise', 0.10, 0.0, -240);
        this.queueTone(720, 0.09, 'sine', 0.08, 0.02, -320);
    }

    playHarvest(): void {
        const freqs = [660, 880, 1100];
        freqs.forEach((f, i) => this.queueTone(f, 0.12, 'triangle', 0.18, i * 0.06));
    }

    playSell(): void {
        this.queueTone(880, 0.09, 'square', 0.08);
        this.queueTone(1320, 0.15, 'triangle', 0.18, 0.07);
        this.queueTone(1760, 0.12, 'sine', 0.10, 0.14);
    }

    playBuy(): void {
        this.queueTone(220, 0.12, 'triangle', 0.20);
        this.queueTone(330, 0.10, 'sine', 0.14, 0.08);
    }

    playDone(): void {
        this.queueTone(980, 0.20, 'sine', 0.18);
        this.queueTone(1470, 0.26, 'sine', 0.12, 0.10);
    }

    playChirp(): void {
        this.queueTone(880 + Math.random() * 320, 0.08, 'sine', 0.14, 0.0, 420);
        this.queueTone(1250, 0.06, 'sine', 0.09, 0.09, 300);
    }

    playLevel(): void {
        const freqs = [523, 659, 784, 1046];
        freqs.forEach((f, i) => this.queueTone(f, 0.18, 'triangle', 0.20, i * 0.09));
    }

    playQuest(): void {
        const freqs = [784, 988, 1175, 1568];
        freqs.forEach((f, i) => this.queueTone(f, 0.15, 'triangle', 0.18, i * 0.07));
    }

    playError(): void {
        this.queueTone(160, 0.18, 'sawtooth', 0.10, 0.0, -40);
    }

    playClick(): void {
        this.queueTone(500, 0.05, 'sine', 0.07);
    }

    playReady(): void {
        this.queueTone(1240, 0.10, 'sine', 0.09);
    }
}

export const AudioManager = new AudioManagerImpl();
