import { sys } from 'cc';
import { GameData, ItemMeta, QuestDef } from '../data/GameData';
import { StoryData, StoryScript } from '../data/StoryData';
import { AudioManager } from './AudioManager';

export interface PlotState {
    unlocked: boolean;
    terrain: 'dryland' | 'water';
    crop: string;
    t: number;
    need: number;
    watered: boolean;
    ready: boolean;
    fertilized: boolean;
    pest: string;
}

export interface BlockState {
    unlocked: boolean;
    soil_tier: number;
    plots: PlotState[];
}

export interface FacState {
    own: boolean;
    lv: number;
    busy: boolean;
    t: number;
    need: number;
    auto: boolean;
}

export interface BeastState {
    own: boolean;
    t: number;
}

export interface HeroineState {
    act: number;
    hidden_affection: number;
    revisit_count: number;
    stage1_complete: boolean;
    gift1_done: boolean;
    gift2_done: boolean;
    done_tags: string[];
}

export interface SaveState {
    v: number;
    gold: number;
    xp: number;
    level: number;
    day: number;
    dayT: number;
    weather: string;
    sel: string;
    sel_water: string;
    tab: string;
    active_region: 'dryland' | 'town' | 'chengnan';
    active_block: number;
    regions: Record<string, boolean>;
    seeds: Record<string, number>;
    inv: Record<string, number>;
    supplies: Record<string, number>;
    auto: Record<string, boolean>;
    blocks: BlockState[];
    plots: PlotState[];
    paddy_plots: PlotState[];
    facs: Record<string, FacState>;
    beasts: Record<string, BeastState>;
    penSlots: number;
    tools: Record<string, number>;
    town: {
        hidden_unlocked: Record<string, boolean>;
        shop_opened: Record<string, boolean>;
        npc_affinity: Record<string, number>;
        total_sales: number;
        sales_by_kind: Record<string, number>;
        visit_count: number;
        special_triggered: string[];
        free_black_granted: boolean;
        red_soil_announced: boolean;
    };
    story: {
        prologue_done: boolean;
        chen_qianqian: HeroineState;
        qinghe: HeroineState;
        [k: string]: unknown;
    };
    crop_harvested: Record<string, number>;
    qi: number;
    won: boolean;
    seenWelcome: boolean;
    mods: Record<string, number>;
    newTab: Record<string, boolean>;
    stats: {
        harvests: number;
        planted: number;
        processed: number;
        sold: number;
        earned: number;
        jindan: number;
        playtime: number;
        byPath: Record<string, number>;
    };
    redeemed_codes: string[];
    settings: {
        sound: boolean;
        bgm?: boolean;
        speed: number;
    };
}

type Listener = (...args: any[]) => void;

class GameStateImpl {
    static readonly HEROINE_IDS: string[] = ['chen_qianqian', 'qinghe'];

    S!: SaveState;
    ITEMS: Record<string, ItemMeta> = {};
    flavorLine: string = GameData.FLAVORS[0];
    panelDirty = false;

    private _saveDirty = false;
    private _saveAcc = 0;
    private _autoFacAcc = 0;
    private _autoPartnerAcc = 0;
    private _pestAcc = 0;
    private _pestNext = 22.0;
    private _partnerBubbleAcc = 0;
    private _partnerBubbleNext = 18.0;
    private _bulk = false;
    private _bubbleAcc = 0;
    private _bubbleNext = 14.0;
    private _flavorAcc = 0;
    private _readySfxCd = 0;
    private _initialized = false;
    private _listeners: Map<string, Set<Listener>> = new Map();

    on(event: string, fn: Listener): void {
        let set = this._listeners.get(event);
        if (!set) {
            set = new Set();
            this._listeners.set(event, set);
        }
        set.add(fn);
    }

    off(event: string, fn: Listener): void {
        this._listeners.get(event)?.delete(fn);
    }

    clearAllListeners(): void {
        this._listeners.clear();
    }

    emit(event: string, ...args: any[]): void {
        const set = this._listeners.get(event);
        if (!set) return;
        for (const fn of Array.from(set)) {
            fn(...args);
        }
    }

    init(): void {
        if (this._initialized) return;
        this._initialized = true;
        this.ITEMS = GameData.getItemsMap();
        if (!this.loadGame()) {
            this.S = this._freshState();
        }
        AudioManager.setEnabled(!!this.S.settings.sound);
        AudioManager.setBgmEnabled(this.S.settings.bgm !== false);
    }

    private _emitStateChanged(): void {
        if (!this._bulk) {
            this.emit('state_changed');
        }
    }

    private _playReadySfx(): void {
        if (this._readySfxCd <= 0) {
            this._readySfxCd = 0.9;
            AudioManager.playReady();
        }
    }

    private _makeEmptyPlot(terrain: 'dryland' | 'water' = 'dryland', unlocked = true): PlotState {
        return {
            unlocked,
            terrain,
            crop: '',
            t: 0,
            need: 0,
            watered: terrain === 'water',
            ready: false,
            fertilized: false,
            pest: '',
        };
    }

    private _freshBlocks(): BlockState[] {
        const blocks: BlockState[] = [];
        for (let bi = 0; bi < GameData.BLOCK_COUNT; bi++) {
            const bplots: PlotState[] = [];
            for (let pi = 0; pi < GameData.PLOTS_PER_BLOCK; pi++) {
                const isUnlk = bi === 0 ? pi < 4 : true;
                bplots.push(this._makeEmptyPlot('dryland', isUnlk));
            }
            blocks.push({
                unlocked: bi === 0,
                soil_tier: 0,
                plots: bplots,
            });
        }
        return blocks;
    }

    private _syncActivePlotsRef(): void {
        if (!this.S || !this.S.blocks) return;
        const bi = Math.max(0, Math.min(GameData.BLOCK_COUNT - 1, Math.floor(this.S.active_block || 0)));
        this.S.active_block = bi;
        this.S.plots = this.S.blocks[bi].plots;
    }

    private _freshState(): SaveState {
        const blocks = this._freshBlocks();
        const plots = blocks[0].plots;

        const paddyPlots: PlotState[] = [];
        for (let i = 0; i < GameData.PADDY_PLOT_COUNT; i++) {
            paddyPlots.push(this._makeEmptyPlot('water', i < GameData.PADDY_INITIAL_UNLOCKED));
        }

        const zhuyu = GameData.getCrop('zhuyu')!;
        const xuncao = GameData.getCrop('xuncao')!;
        plots[0].crop = 'zhuyu';
        plots[0].need = zhuyu.grow;
        plots[0].t = zhuyu.grow;
        plots[0].ready = true;

        plots[1].crop = 'zhuyu';
        plots[1].need = zhuyu.grow;
        plots[1].t = 15.0;

        plots[2].crop = 'xuncao';
        plots[2].need = xuncao.grow;
        plots[2].t = 13.0;

        const facs: Record<string, FacState> = {};
        for (const f of GameData.FACS) {
            facs[f.id] = { own: false, lv: 1, busy: false, t: 0, need: 0, auto: false };
        }

        const beasts: Record<string, BeastState> = {};
        for (const b of GameData.BEASTS) {
            beasts[b.id] = { own: false, t: 0 };
        }

        const inv: Record<string, number> = {};
        for (const k of GameData.INV_ORDER) {
            inv[k] = 0;
        }

        const seeds: Record<string, number> = {};
        const cropHarvested: Record<string, number> = {};
        for (const c of GameData.CROPS) {
            seeds[c.id] = 0;
            cropHarvested[c.id] = 0;
        }
        seeds['zhuyu'] = 5;
        seeds['xuncao'] = 2;

        const npcAffinity: Record<string, number> = {};
        for (const npc of GameData.TOWN_NPCS) {
            npcAffinity[npc.id] = 0;
        }

        const hiddenShops: Record<string, boolean> = {};
        const shopOpened: Record<string, boolean> = {};
        for (const sh of GameData.TOWN_SHOPS) {
            if (sh.hidden) hiddenShops[sh.id] = false;
            else shopOpened[sh.id] = false;
        }

        const s: SaveState = {
            v: GameData.SAVE_VERSION,
            gold: 120,
            xp: 0,
            level: 1,
            day: 1,
            dayT: 0,
            weather: 'sunny',
            sel: 'zhuyu',
            sel_water: 'qingping',
            tab: 'market',
            active_region: 'dryland',
            active_block: 0,
            regions: { dryland: true, town: false, chengnan: false },
            seeds,
            inv,
            supplies: { fertilizer: 0, potion_aphid: 0, potion_borer: 0, potion_moth: 0 },
            auto: { harvest: false, water: false, pest: false },
            blocks,
            plots,
            paddy_plots: paddyPlots,
            facs,
            beasts,
            penSlots: 2,
            tools: { shui: 1, lian: 1 },
            town: {
                hidden_unlocked: hiddenShops,
                shop_opened: shopOpened,
                npc_affinity: npcAffinity,
                total_sales: 0,
                sales_by_kind: { crop: 0, good: 0, beast: 0 },
                visit_count: 0,
                special_triggered: [],
                free_black_granted: false,
                red_soil_announced: false,
            },
            story: {
                prologue_done: false,
                chen_qianqian: { act: 0, hidden_affection: 0, revisit_count: 0, stage1_complete: false, gift1_done: false, gift2_done: false, done_tags: [] },
                qinghe: { act: 0, hidden_affection: 0, revisit_count: 0, stage1_complete: false, gift1_done: false, gift2_done: false, done_tags: [] },
            },
            crop_harvested: cropHarvested,
            qi: 0,
            won: false,
            seenWelcome: false,
            mods: {},
            newTab: {},
            stats: {
                harvests: 0, planted: 0, processed: 0, sold: 0,
                earned: 0, jindan: 0, playtime: 0,
                byPath: { raw: 0, good: 0, beast: 0, town: 0, dig: 0, quest: 0 },
            },
            redeemed_codes: [],
            settings: { sound: true, bgm: true, speed: 1 },
        };
        this._rollMods(s);
        return s;
    }

    private _rollMods(s: SaveState): void {
        for (const c of GameData.CROPS) {
            s.mods[c.id] = Math.round((0.85 + Math.random() * 0.45) * 100) / 100;
        }
        const hot = GameData.CROPS[Math.floor(Math.random() * GameData.CROPS.length)];
        s.mods[hot.id] = Math.round((1.35 + Math.random() * 0.20) * 100) / 100;
    }

    private _rollWeather(): string {
        const r = Math.floor(Math.random() * 5);
        if (r === 0) return 'cloudy';
        if (r === 1) return 'rainy';
        return 'sunny';
    }

    private _applyRainAutoWater(): void {
        for (let bi = 0; bi < GameData.BLOCK_COUNT; bi++) {
            const blk = this.S.blocks[bi];
            if (!blk.unlocked) continue;
            for (let i = 0; i < blk.plots.length; i++) {
                const p = blk.plots[i];
                if (p.crop !== '' && !p.ready && !p.watered) {
                    p.watered = true;
                    if (bi === this.S.active_block) {
                        this.emit('plot_updated', i);
                    }
                }
            }
        }
    }

    private static _safeInt(v: unknown, fallback = 0): number {
        if (typeof v === 'number' && Number.isFinite(v)) return Math.floor(v);
        if (typeof v === 'string' && v.trim() !== '' && !Number.isNaN(Number(v))) return Math.floor(Number(v));
        return fallback;
    }

    private static _safeFloat(v: unknown, fallback = 0): number {
        if (typeof v === 'number' && Number.isFinite(v)) return v;
        if (typeof v === 'string' && v.trim() !== '' && !Number.isNaN(Number(v))) return Number(v);
        return fallback;
    }

    private static _safeBool(v: unknown, fallback = false): boolean {
        if (typeof v === 'boolean') return v;
        if (typeof v === 'number') return v !== 0;
        if (typeof v === 'string') {
            const s = v.trim().toLowerCase();
            if (s === 'true' || s === '1' || s === 'yes') return true;
            if (s === 'false' || s === '0' || s === 'no' || s === '') return false;
        }
        return fallback;
    }

    private _restorePlotFields(dst: PlotState, dp: Record<string, unknown>, terrain: 'dryland' | 'water'): void {
        dst.unlocked = GameStateImpl._safeBool(dp.unlocked, dst.unlocked);
        dst.terrain = terrain;
        const cid = String(dp.crop || '');
        const cdef = GameData.getCrop(cid);
        if (!cdef || cdef.terrain !== terrain) {
            dst.crop = '';
            dst.t = 0;
            dst.need = 0;
            dst.watered = terrain === 'water';
            dst.ready = false;
            dst.fertilized = false;
            dst.pest = '';
            return;
        }
        dst.crop = cid;
        const defNeed = Math.max(1, cdef.grow);
        const needV = Math.min(24 * 3600, Math.max(1, GameStateImpl._safeFloat(dp.need, defNeed)));
        const tV = Math.max(0, Math.min(needV, GameStateImpl._safeFloat(dp.t, 0)));
        dst.need = needV;
        dst.t = tV;
        dst.watered = terrain === 'water' ? true : GameStateImpl._safeBool(dp.watered, false);
        dst.fertilized = terrain === 'water' ? false : GameStateImpl._safeBool(dp.fertilized, false);
        if (terrain === 'water') {
            dst.pest = '';
        } else {
            const pid = String(dp.pest || '');
            dst.pest = GameData.PEST_DEFS[pid] ? pid : '';
        }
        dst.ready = tV >= needV;
    }

    saveSoon(): void {
        this._saveDirty = true;
    }

    saveGame(): void {
        if (!this.S) return;
        this.S.v = GameData.SAVE_VERSION;
        const copy: Record<string, unknown> = { ...this.S };
        delete copy.plots;
        try {
            sys.localStorage.setItem(GameData.SAVE_KEY, JSON.stringify(copy));
            this._saveDirty = false;
        } catch {
            // Ignore storage quota errors in restricted environments
        }
    }

    loadGame(): boolean {
        let raw: string | null = null;
        try {
            raw = sys.localStorage.getItem(GameData.SAVE_KEY);
        } catch {
            return false;
        }
        if (!raw) return false;
        let d: Record<string, any>;
        try {
            d = JSON.parse(raw);
        } catch {
            return false;
        }
        if (!d || typeof d !== 'object') return false;
        const ver = GameStateImpl._safeInt(d.v, 0);
        if (ver < 1 || ver > GameData.SAVE_VERSION) return false;

        const base = this._freshState();
        base.gold = Math.max(0, GameStateImpl._safeInt(d.gold, base.gold));
        base.xp = Math.max(0, GameStateImpl._safeInt(d.xp, base.xp));
        base.level = Math.max(1, Math.min(GameData.MAX_LEVEL, GameStateImpl._safeInt(d.level, base.level)));
        base.day = Math.max(1, GameStateImpl._safeInt(d.day, base.day));
        base.dayT = Math.max(0, Math.min(GameData.DAY_LEN, GameStateImpl._safeFloat(d.dayT, base.dayT)));
        const wv = String(d.weather || 'sunny');
        base.weather = GameData.WEATHER_DEFS[wv] ? wv : 'sunny';
        base.penSlots = Math.max(2, Math.min(2 + GameData.PEN_COSTS.length, GameStateImpl._safeInt(d.penSlots, base.penSlots)));
        base.qi = Math.max(0, Math.min(GameData.QUESTS.length, GameStateImpl._safeInt(d.qi, base.qi)));
        base.won = GameStateImpl._safeBool(d.won, base.won);
        base.seenWelcome = GameStateImpl._safeBool(d.seenWelcome, base.seenWelcome);

        const selV = String(d.sel || 'zhuyu');
        const sc = GameData.getCrop(selV);
        base.sel = sc && sc.terrain === 'dryland' ? selV : 'zhuyu';

        const selW = String(d.sel_water || 'qingping');
        const wc = GameData.getCrop(selW);
        base.sel_water = wc && wc.terrain === 'water' ? selW : 'qingping';

        const tabV = String(d.tab || 'market');
        base.tab = GameData.TABS.some((t) => t.id === tabV) ? tabV : 'market';

        base.regions.town = base.level >= GameData.TOWN_UNLOCK_LEVEL;
        base.regions.chengnan = base.level >= GameData.CHENGNAN_UNLOCK_LEVEL;
        const regV = String(d.active_region || 'dryland') as 'dryland' | 'town' | 'chengnan';
        if ((regV === 'dryland' || regV === 'town' || regV === 'chengnan') && base.regions[regV]) {
            base.active_region = regV;
        } else {
            base.active_region = 'dryland';
        }
        base.active_block = Math.max(0, Math.min(GameData.BLOCK_COUNT - 1, GameStateImpl._safeInt(d.active_block, 0)));

        if (d.seeds && typeof d.seeds === 'object') {
            for (const k of Object.keys(base.seeds)) {
                if (k in d.seeds) base.seeds[k] = Math.max(0, GameStateImpl._safeInt(d.seeds[k], 0));
            }
        }
        if (d.inv && typeof d.inv === 'object') {
            for (const k of GameData.INV_ORDER) {
                if (k in d.inv) base.inv[k] = Math.max(0, GameStateImpl._safeInt(d.inv[k], 0));
            }
        }
        if (d.supplies && typeof d.supplies === 'object') {
            for (const k of Object.keys(base.supplies)) {
                if (k in d.supplies) base.supplies[k] = Math.max(0, GameStateImpl._safeInt(d.supplies[k], 0));
            }
        }
        if (d.auto && typeof d.auto === 'object') {
            for (const k of Object.keys(base.auto)) {
                if (k in d.auto) base.auto[k] = GameStateImpl._safeBool(d.auto[k], false);
            }
        }

        if (Array.isArray(d.blocks)) {
            const count = Math.min(GameData.BLOCK_COUNT, d.blocks.length);
            for (let bi = 0; bi < count; bi++) {
                const db = d.blocks[bi];
                if (db && typeof db === 'object') {
                    base.blocks[bi].unlocked = bi === 0 || GameStateImpl._safeBool(db.unlocked, false);
                    base.blocks[bi].soil_tier = Math.max(0, Math.min(GameData.SOIL_TIERS.length - 1, GameStateImpl._safeInt(db.soil_tier, 0)));
                    if (Array.isArray(db.plots)) {
                        const pCount = Math.min(GameData.PLOTS_PER_BLOCK, db.plots.length);
                        for (let pi = 0; pi < pCount; pi++) {
                            if (db.plots[pi] && typeof db.plots[pi] === 'object') {
                                this._restorePlotFields(base.blocks[bi].plots[pi], db.plots[pi], 'dryland');
                            }
                        }
                    }
                }
            }
        }
        if (!base.blocks[base.active_block].unlocked) base.active_block = 0;

        if (Array.isArray(d.paddy_plots)) {
            const count = Math.min(GameData.PADDY_PLOT_COUNT, d.paddy_plots.length);
            for (let i = 0; i < count; i++) {
                if (d.paddy_plots[i] && typeof d.paddy_plots[i] === 'object') {
                    this._restorePlotFields(base.paddy_plots[i], d.paddy_plots[i], 'water');
                }
            }
        }

        if (d.town && typeof d.town === 'object') {
            const dt = d.town;
            if (dt.hidden_unlocked && typeof dt.hidden_unlocked === 'object') {
                for (const hk of Object.keys(base.town.hidden_unlocked)) {
                    if (hk in dt.hidden_unlocked) base.town.hidden_unlocked[hk] = GameStateImpl._safeBool(dt.hidden_unlocked[hk], false);
                }
            }
            if (dt.shop_opened && typeof dt.shop_opened === 'object') {
                for (const sk of Object.keys(base.town.shop_opened)) {
                    if (sk in dt.shop_opened) base.town.shop_opened[sk] = GameStateImpl._safeBool(dt.shop_opened[sk], false);
                }
            }
            if (dt.npc_affinity && typeof dt.npc_affinity === 'object') {
                for (const nk of Object.keys(base.town.npc_affinity)) {
                    if (nk in dt.npc_affinity) base.town.npc_affinity[nk] = Math.max(0, GameStateImpl._safeInt(dt.npc_affinity[nk], 0));
                }
            }
            if ('total_sales' in dt) base.town.total_sales = Math.max(0, GameStateImpl._safeInt(dt.total_sales, 0));
            if (dt.sales_by_kind && typeof dt.sales_by_kind === 'object') {
                for (const kk of ['crop', 'good', 'beast']) {
                    if (kk in dt.sales_by_kind) base.town.sales_by_kind[kk] = Math.max(0, GameStateImpl._safeInt(dt.sales_by_kind[kk], 0));
                }
            }
            if ('visit_count' in dt) base.town.visit_count = Math.max(0, GameStateImpl._safeInt(dt.visit_count, 0));
            if (Array.isArray(dt.special_triggered)) {
                const st: string[] = [];
                for (const item of dt.special_triggered) {
                    const sv = String(item || '');
                    if (sv && !st.includes(sv)) st.push(sv);
                }
                base.town.special_triggered = st;
            }
            if ('free_black_granted' in dt) base.town.free_black_granted = GameStateImpl._safeBool(dt.free_black_granted, false);
            if ('red_soil_announced' in dt) base.town.red_soil_announced = GameStateImpl._safeBool(dt.red_soil_announced, false);
        }

        if (d.story && typeof d.story === 'object') {
            const dst = d.story;
            if ('prologue_done' in dst) base.story.prologue_done = GameStateImpl._safeBool(dst.prologue_done, false);
            for (const hid of GameStateImpl.HEROINE_IDS) {
                const dh = dst[hid];
                if (dh && typeof dh === 'object') {
                    const hDst = base.story[hid] as HeroineState;
                    const actV = Math.max(0, Math.min(5, GameStateImpl._safeInt(dh.act, 0)));
                    hDst.act = actV;
                    hDst.hidden_affection = Math.max(0, GameStateImpl._safeInt(dh.hidden_affection, 0));
                    hDst.revisit_count = Math.max(0, GameStateImpl._safeInt(dh.revisit_count, 0));
                    hDst.stage1_complete = GameStateImpl._safeBool(dh.stage1_complete, false);
                    hDst.gift1_done = GameStateImpl._safeBool(dh.gift1_done, false);
                    hDst.gift2_done = GameStateImpl._safeBool(dh.gift2_done, false);
                    const dtArr: string[] = [];
                    if (Array.isArray(dh.done_tags)) {
                        for (const ti of dh.done_tags) {
                            const ts = String(ti || '');
                            if (ts && !dtArr.includes(ts)) dtArr.push(ts);
                        }
                    } else {
                        for (let ai = 1; ai <= actV; ai++) dtArr.push('act' + ai);
                    }
                    hDst.done_tags = dtArr;
                }
            }
        }

        if (d.crop_harvested && typeof d.crop_harvested === 'object') {
            for (const ck of Object.keys(base.crop_harvested)) {
                if (ck in d.crop_harvested) base.crop_harvested[ck] = Math.max(0, GameStateImpl._safeInt(d.crop_harvested[ck], 0));
            }
        }
        if (d.facs && typeof d.facs === 'object') {
            for (const fdef of GameData.FACS) {
                const df = d.facs[fdef.id];
                if (df && typeof df === 'object') {
                    const dstF = base.facs[fdef.id];
                    dstF.own = GameStateImpl._safeBool(df.own, false);
                    dstF.lv = Math.max(1, Math.min(3, GameStateImpl._safeInt(df.lv, 1)));
                    dstF.auto = GameStateImpl._safeBool(df.auto, false);
                    const isBusy = GameStateImpl._safeBool(df.busy, false) && dstF.own;
                    dstF.busy = isBusy;
                    if (isBusy) {
                        const fNeed = Math.max(1, GameStateImpl._safeFloat(df.need, fdef.time));
                        dstF.need = fNeed;
                        dstF.t = Math.max(0, Math.min(fNeed, GameStateImpl._safeFloat(df.t, 0)));
                    } else {
                        dstF.need = 0;
                        dstF.t = 0;
                    }
                }
            }
        }
        if (d.beasts && typeof d.beasts === 'object') {
            for (const bdef of GameData.BEASTS) {
                const db = d.beasts[bdef.id];
                if (db && typeof db === 'object') {
                    base.beasts[bdef.id].own = GameStateImpl._safeBool(db.own, false);
                    base.beasts[bdef.id].t = Math.max(0, Math.min(Math.max(1, bdef.period), GameStateImpl._safeFloat(db.t, 0)));
                }
            }
        }
        if (d.tools && typeof d.tools === 'object') {
            base.tools.shui = Math.max(1, Math.min(3, GameStateImpl._safeInt(d.tools.shui, 1)));
            base.tools.lian = Math.max(1, Math.min(3, GameStateImpl._safeInt(d.tools.lian, 1)));
        }
        if (d.stats && typeof d.stats === 'object') {
            for (const sk of ['harvests', 'planted', 'processed', 'sold', 'earned', 'jindan'] as const) {
                if (sk in d.stats) base.stats[sk] = Math.max(0, GameStateImpl._safeInt(d.stats[sk], 0));
            }
            if ('playtime' in d.stats) base.stats.playtime = Math.max(0, GameStateImpl._safeFloat(d.stats.playtime, 0));
            if (d.stats.byPath && typeof d.stats.byPath === 'object') {
                for (const pk of Object.keys(base.stats.byPath)) {
                    if (pk in d.stats.byPath) base.stats.byPath[pk] = Math.max(0, GameStateImpl._safeInt(d.stats.byPath[pk], 0));
                }
            }
        }
        if (d.settings && typeof d.settings === 'object') {
            base.settings.sound = GameStateImpl._safeBool(d.settings.sound, true);
            base.settings.bgm = GameStateImpl._safeBool(d.settings.bgm, true);
            const spd = GameStateImpl._safeInt(d.settings.speed, 1);
            base.settings.speed = spd === 1 || spd === 2 || spd === 3 ? spd : 1;
        }
        if (d.newTab && typeof d.newTab === 'object') {
            for (const t of GameData.TABS) {
                if (t.id in d.newTab) base.newTab[t.id] = GameStateImpl._safeBool(d.newTab[t.id], false);
            }
        }
        if (Array.isArray(d.redeemed_codes)) {
            const rc: string[] = [];
            for (const item of d.redeemed_codes) {
                const cstr = String(item || '').trim().toUpperCase();
                if (cstr && !rc.includes(cstr)) rc.push(cstr);
            }
            base.redeemed_codes = rc;
        }
        if (d.mods && typeof d.mods === 'object') {
            for (const c of GameData.CROPS) {
                if (c.id in d.mods) {
                    base.mods[c.id] = Math.max(0.5, Math.min(2.0, GameStateImpl._safeFloat(d.mods[c.id], 1.0)));
                }
            }
        }

        this.S = base;
        this._syncActivePlotsRef();
        for (const hid of GameStateImpl.HEROINE_IDS) {
            if ((this.S.story[hid] as HeroineState).act === 0) {
                this.S.town.special_triggered = this.S.town.special_triggered.filter((e) => e !== 'evt_' + hid);
            }
        }
        this.checkTownShopUnlocks();
        this.checkHiddenShopUnlocks();
        return true;
    }

    resetGame(): void {
        try {
            sys.localStorage.removeItem(GameData.SAVE_KEY);
        } catch {
            // ignore
        }
        this.S = this._freshState();
        this.flavorLine = GameData.FLAVORS[0];
        this._saveDirty = false;
        this._saveAcc = 0;
        this._autoFacAcc = 0;
        this._autoPartnerAcc = 0;
        this._pestAcc = 0;
        this._partnerBubbleAcc = 0;
        this._readySfxCd = 0;
        this._bulk = false;
        this._bubbleAcc = 0;
        this._flavorAcc = 0;
        this.panelDirty = false;
        this.saveGame();
        this.emit('state_changed');
        this.emit('toast_requested', '山谷已重置，新的故事开始啦', 'info');
    }

    tick(delta: number): void {
        if (!this.S) return;
        if (this._readySfxCd > 0) this._readySfxCd = Math.max(0, this._readySfxCd - delta);
        const realDt = Math.min(delta, 0.1);
        const gdt = realDt * this.S.settings.speed;
        this.S.stats.playtime += realDt;

        const wdef = GameData.WEATHER_DEFS[this.S.weather] || GameData.WEATHER_DEFS.sunny;
        const baseDryMul = (this.ownBeast('ershu') ? 1.1 : 1.0) * wdef.growDryMul;
        const waterGrowMul = (this.ownBeast('ershu') ? 1.1 : 1.0) * (this.ownBeast('fuzhu') ? 1.15 : 1.0) * wdef.growPaddyMul;
        const procMul = this.ownBeast('bifang') ? 1.3 : 1.0;

        const activeBi = this.S.active_block;
        for (let bi = 0; bi < GameData.BLOCK_COUNT; bi++) {
            const blk = this.S.blocks[bi];
            if (!blk.unlocked) continue;
            const tier = Math.max(0, Math.min(2, blk.soil_tier || 0));
            const soilMul = GameData.SOIL_TIERS[tier].speedMul;
            for (let i = 0; i < blk.plots.length; i++) {
                const p = blk.plots[i];
                if (p.crop !== '' && !p.ready) {
                    const pestMul = p.pest !== '' ? GameData.PEST_GROW_FACTOR : 1.0;
                    p.t += gdt * baseDryMul * soilMul * pestMul;
                    if (p.t >= p.need) {
                        p.t = p.need;
                        p.ready = true;
                        p.pest = '';
                        if (bi === activeBi) this.emit('plot_updated', i);
                        this._playReadySfx();
                    }
                }
            }
        }

        if (this.isChengnanUnlocked()) {
            for (let i = 0; i < this.S.paddy_plots.length; i++) {
                const pp = this.S.paddy_plots[i];
                if (pp.unlocked && pp.crop !== '' && !pp.ready) {
                    pp.t += gdt * waterGrowMul;
                    if (pp.t >= pp.need) {
                        pp.t = pp.need;
                        pp.ready = true;
                        this.emit('paddy_plot_updated', i);
                        this._playReadySfx();
                    }
                }
            }
        }

        this._pestAcc += gdt * wdef.pestMul;
        if (this._pestAcc >= this._pestNext) {
            this._pestAcc = 0;
            this._pestNext = 20.0 + Math.random() * 16.0;
            this._trySpawnPest();
        }

        this._autoPartnerAcc += gdt;
        if (this._autoPartnerAcc >= 2.2) {
            this._autoPartnerAcc = 0;
            this._runPartnerAutomation();
        }

        this._autoFacAcc += gdt;
        const checkAuto = this._autoFacAcc >= 1.0;
        if (checkAuto) this._autoFacAcc = 0;
        for (const fdef of GameData.FACS) {
            const f = this.S.facs[fdef.id];
            if (f.own && f.busy) {
                f.t += gdt * procMul;
                if (f.t >= f.need) this._facComplete(fdef.id);
            } else if (checkAuto && f.own && !f.busy && f.lv >= 3 && f.auto && this.hasFacInputs(fdef)) {
                for (const k of Object.keys(fdef.inp)) {
                    this.S.inv[k] = (this.S.inv[k] || 0) - fdef.inp[k];
                }
                f.busy = true;
                f.t = 0;
                f.need = fdef.time * 0.55;
                this.panelDirty = true;
                this.saveSoon();
            }
        }

        for (const bdef of GameData.BEASTS) {
            const b = this.S.beasts[bdef.id];
            if (!b.own) continue;
            b.t += gdt;
            if (b.t >= bdef.period) {
                b.t -= bdef.period;
                if (bdef.gold > 0) {
                    this.addGold(bdef.gold, 'dig');
                    this.emit('floater_requested', 'beast:' + bdef.id, `+${bdef.gold} 当康寻宝`, 'crit');
                    this.panelDirty = true;
                } else {
                    this.S.inv[bdef.product] = (this.S.inv[bdef.product] || 0) + 1;
                    this.emit('floater_requested', 'beast:' + bdef.id, '+1 ' + this.ITEMS[bdef.product].n, 'good');
                    this.panelDirty = true;
                }
                this.emit('beast_pop_requested', bdef.id);
                AudioManager.playChirp();
                this.saveSoon();
            }
        }

        this.S.dayT += gdt;
        if (this.S.dayT >= GameData.DAY_LEN) {
            this.S.dayT -= GameData.DAY_LEN;
            this.S.day += 1;
            this._rollMods(this.S);
            const newW = this._rollWeather();
            this.S.weather = newW;
            if (newW === 'rainy') this._applyRainAutoWater();
            this.emit('weather_changed', newW);
            let hotC = GameData.CROPS[0];
            for (const c of GameData.CROPS) {
                if ((this.S.mods[c.id] || 1) > (this.S.mods[hotC.id] || 1)) hotC = c;
            }
            const wn = GameData.WEATHER_DEFS[newW].n;
            this.emit('toast_requested', `第${this.S.day}天 · ${wn} · 今日热销：${hotC.n} ×${(this.S.mods[hotC.id] || 1).toFixed(2)}`, 'info');
            this.panelDirty = true;
            this.saveSoon();
            this._emitStateChanged();
        }

        this._flavorAcc += delta;
        if (this._flavorAcc >= 9.0) {
            this._flavorAcc = 0;
            this.flavorLine = GameData.FLAVORS[Math.floor(Math.random() * GameData.FLAVORS.length)];
        }

        this._bubbleAcc += delta;
        if (this._bubbleAcc >= this._bubbleNext) {
            this._bubbleAcc = 0;
            this._bubbleNext = 16.0 + Math.random() * 14.0;
            const owned = this.getOwnedBeasts();
            if (owned.length > 0) {
                const bdef = owned[Math.floor(Math.random() * owned.length)];
                this.emit('beast_bubble_requested', bdef.id, bdef.lines[Math.floor(Math.random() * bdef.lines.length)]);
            }
        }

        this._partnerBubbleAcc += delta;
        if (this._partnerBubbleAcc >= this._partnerBubbleNext) {
            this._partnerBubbleAcc = 0;
            this._partnerBubbleNext = 20.0 + Math.random() * 16.0;
            const visitors = this.getActiveHomeVisitors();
            if (visitors.length > 0 && this.S.active_region === 'dryland') {
                const hid = visitors[Math.floor(Math.random() * visitors.length)];
                this._emitPartnerRandomLine(hid);
            }
        }

        this._saveAcc += delta;
        if (this._saveAcc >= 10.0) {
            this._saveAcc = 0;
            if (this._saveDirty) this.saveGame();
        }
    }

    private _emitPartnerRandomLine(hid: string): void {
        const pdata = StoryData.PARTNER_LINES[hid];
        if (!pdata) return;
        const w = this.S.weather || 'sunny';
        const pool: string[] = Math.random() < 0.55 && pdata.weather ? (pdata.weather[w] || []) : (pdata.idle || []);
        if (pool.length > 0) {
            this.emit('partner_bubble_requested', hid, pool[Math.floor(Math.random() * pool.length)]);
        }
    }

    clickPartner(hid: string): void {
        const pdata = StoryData.PARTNER_LINES[hid];
        if (!pdata) return;
        const cl: string[] = pdata.click || [];
        if (cl.length > 0) {
            this.emit('partner_bubble_requested', hid, cl[Math.floor(Math.random() * cl.length)]);
            AudioManager.playChirp();
        }
    }

    private _trySpawnPest(): void {
        const candidates: Array<{ bi: number; pi: number }> = [];
        for (let bi = 0; bi < GameData.BLOCK_COUNT; bi++) {
            const blk = this.S.blocks[bi];
            if (!blk.unlocked) continue;
            for (let pi = 0; pi < blk.plots.length; pi++) {
                const p = blk.plots[pi];
                if (p.unlocked && p.crop !== '' && !p.ready && p.pest === '') {
                    candidates.push({ bi, pi });
                }
            }
        }
        if (candidates.length === 0) return;
        const pick = candidates[Math.floor(Math.random() * candidates.length)];
        const w = this.S.weather || 'sunny';
        const r = Math.random();
        let pestId = 'aphid';
        if (w === 'sunny') pestId = r < 0.65 ? 'aphid' : (r < 0.85 ? 'borer' : 'moth');
        else if (w === 'rainy') pestId = r < 0.65 ? 'moth' : (r < 0.85 ? 'borer' : 'aphid');
        else pestId = r < 0.55 ? 'borer' : (r < 0.80 ? 'aphid' : 'moth');

        this.S.blocks[pick.bi].plots[pick.pi].pest = pestId;
        if (pick.bi === this.S.active_block) {
            this.emit('plot_updated', pick.pi);
            if (this.S.active_region === 'dryland') {
                this.emit('toast_requested', GameData.PEST_DEFS[pestId].warn, 'warn');
            }
        }
        this.saveSoon();
    }

    isAutoHarvestUnlocked(): boolean {
        const st = this.S.story.chen_qianqian;
        return !!st.stage1_complete || st.act >= 5;
    }

    isAutoWaterUnlocked(): boolean {
        const st = this.S.story.qinghe;
        return !!st.stage1_complete || st.act >= 5;
    }

    isAutoPestUnlocked(): boolean {
        return !!this.S.won || (this.isAutoHarvestUnlocked() && this.isAutoWaterUnlocked());
    }

    toggleAuto(key: 'harvest' | 'water' | 'pest'): void {
        if (key === 'harvest' && !this.isAutoHarvestUnlocked()) {
            this.emit('toast_requested', '完成陈芊芊第一阶段剧情即可解锁自动收割', 'warn');
            return;
        }
        if (key === 'water' && !this.isAutoWaterUnlocked()) {
            this.emit('toast_requested', '完成青禾第一阶段剧情即可解锁自动浇水', 'warn');
            return;
        }
        if (key === 'pest' && !this.isAutoPestUnlocked()) {
            this.emit('toast_requested', '达成两位伙伴相知或「山海谷主」后解锁自动杀虫', 'warn');
            return;
        }
        this.S.auto[key] = !this.S.auto[key];
        const label = key === 'harvest' ? '自动收割' : (key === 'water' ? '自动浇水' : '自动杀虫');
        this.emit('toast_requested', `${label}已${this.S.auto[key] ? '开启' : '关闭'}`, 'ok');
        this.saveSoon();
        this.emit('state_changed');
    }

    private _runPartnerAutomation(): void {
        const activeBi = this.S.active_block;
        if (this.S.auto.harvest && this.isAutoHarvestUnlocked()) {
            let didH = false;
            for (let bi = 0; bi < GameData.BLOCK_COUNT && !didH; bi++) {
                if (!this.S.blocks[bi].unlocked) continue;
                const arr = this.S.blocks[bi].plots;
                for (let pi = 0; pi < arr.length; pi++) {
                    if (arr[pi].ready) {
                        this._harvestBlockPlot(bi, pi, true);
                        this.emit('partner_work_requested', 'chen_qianqian');
                        if (Math.random() < 0.35) {
                            const wl: string[] = StoryData.PARTNER_LINES.chen_qianqian.work_harvest;
                            this.emit('partner_bubble_requested', 'chen_qianqian', wl[Math.floor(Math.random() * wl.length)]);
                        }
                        didH = true;
                        break;
                    }
                }
            }
        }
        if (this.S.auto.water && this.isAutoWaterUnlocked()) {
            let didW = false;
            for (let bi = 0; bi < GameData.BLOCK_COUNT && !didW; bi++) {
                if (!this.S.blocks[bi].unlocked) continue;
                const arr = this.S.blocks[bi].plots;
                for (let pi = 0; pi < arr.length; pi++) {
                    const p = arr[pi];
                    if (p.crop !== '' && !p.ready && !p.watered) {
                        this._waterBlockPlot(bi, pi, true);
                        this.emit('partner_work_requested', 'qinghe');
                        if (Math.random() < 0.35) {
                            const wl: string[] = StoryData.PARTNER_LINES.qinghe.work_water;
                            this.emit('partner_bubble_requested', 'qinghe', wl[Math.floor(Math.random() * wl.length)]);
                        }
                        didW = true;
                        break;
                    }
                }
            }
        }
        if (this.S.auto.pest && this.isAutoPestUnlocked()) {
            let didP = false;
            for (let bi = 0; bi < GameData.BLOCK_COUNT && !didP; bi++) {
                if (!this.S.blocks[bi].unlocked) continue;
                const arr = this.S.blocks[bi].plots;
                for (let pi = 0; pi < arr.length; pi++) {
                    const pestId = arr[pi].pest;
                    if (pestId && GameData.PEST_DEFS[pestId]) {
                        const potId = GameData.PEST_DEFS[pestId].potion;
                        if ((this.S.supplies[potId] || 0) > 0) {
                            this.S.supplies[potId] -= 1;
                            arr[pi].pest = '';
                            if (bi === activeBi) this.emit('plot_updated', pi);
                            const hid = Math.random() < 0.5 ? 'chen_qianqian' : 'qinghe';
                            this.emit('partner_work_requested', hid);
                            if (Math.random() < 0.45) {
                                const wlp: string[] = StoryData.PARTNER_LINES[hid].work_pest;
                                this.emit('partner_bubble_requested', hid, wlp[Math.floor(Math.random() * wlp.length)]);
                            }
                            this.saveSoon();
                            didP = true;
                            break;
                        }
                    }
                }
            }
        }
    }

    getBlockInfo(bi: number) {
        bi = Math.max(0, Math.min(GameData.BLOCK_COUNT - 1, bi));
        const blk = this.S.blocks[bi];
        let unlkPlots = 0;
        let planted = 0;
        let readyCnt = 0;
        let pestCnt = 0;
        let progressSum = 0;
        for (const p of blk.plots) {
            if (p.unlocked) unlkPlots++;
            if (p.crop !== '') {
                planted++;
                if (p.ready) {
                    readyCnt++;
                    progressSum += 1.0;
                } else {
                    progressSum += Math.max(0, Math.min(1, p.t / Math.max(0.1, p.need)));
                }
            }
            if (p.pest !== '') pestCnt++;
        }
        return {
            index: bi,
            unlocked: blk.unlocked,
            soil_tier: Math.max(0, Math.min(2, blk.soil_tier || 0)),
            unlk_plots: unlkPlots,
            planted,
            ready: readyCnt,
            pest: pestCnt,
            avg_progress: planted > 0 ? progressSum / planted : 0,
        };
    }

    setActiveBlock(bi: number): boolean {
        bi = Math.max(0, Math.min(GameData.BLOCK_COUNT - 1, bi));
        if (!this.S.blocks[bi].unlocked) {
            const cost = GameData.BLOCK_COSTS[bi];
            this.emit('toast_requested', `第 ${bi + 1} 大格尚未扩建（需 ${GameData.fmtNum(cost)} 金币）`, 'warn');
            return false;
        }
        this.S.active_block = bi;
        this._syncActivePlotsRef();
        this.emit('block_changed', bi);
        this.saveSoon();
        return true;
    }

    unlockBlock(bi: number): boolean {
        bi = Math.max(0, Math.min(GameData.BLOCK_COUNT - 1, bi));
        if (this.S.blocks[bi].unlocked) return true;
        const cost = GameData.BLOCK_COSTS[bi];
        if (!this.spend(cost)) return false;
        this.S.blocks[bi].unlocked = true;
        AudioManager.playBuy();
        this.emit('toast_requested', `已扩建山海喵谷第 ${bi + 1} 大格（12块新灵田）！`, 'ok');
        this.panelDirty = true;
        this.saveSoon();
        this.emit('state_changed');
        return true;
    }

    isRedSoilUnlocked(): boolean {
        return !!this.S.won;
    }

    upgradeBlockSoil(bi: number): boolean {
        bi = Math.max(0, Math.min(GameData.BLOCK_COUNT - 1, bi));
        const blk = this.S.blocks[bi];
        if (!blk.unlocked) {
            this.emit('toast_requested', '请先扩建该大格灵田', 'warn');
            return false;
        }
        const curTier = blk.soil_tier || 0;
        if (curTier >= 2) {
            this.emit('toast_requested', '该大格已是最高阶「灵蕴红土」', 'info');
            return false;
        }
        const nextTier = curTier + 1;
        if (nextTier === 2 && !this.isRedSoilUnlocked()) {
            this.emit('toast_requested', '达成「山海谷主」目标后解锁红土地升级', 'warn');
            return false;
        }
        const tdef = GameData.SOIL_TIERS[nextTier];
        if (!this.spend(tdef.cost)) return false;
        blk.soil_tier = nextTier;
        AudioManager.playBuy();
        if (nextTier === 1) {
            const lines: string[] = StoryData.SOIL_MASTER_DATA.buy_black_ok;
            this.emit('toast_requested', `G土匠：${lines[Math.floor(Math.random() * lines.length)]}`, 'ok');
        } else {
            this.emit('toast_requested', `第 ${bi + 1} 大格已铺设「灵蕴红土」（速度×${tdef.speedMul.toFixed(2)} · 产量+${tdef.yieldBonus}）！`, 'ok');
        }
        this.saveSoon();
        this.emit('state_changed');
        return true;
    }

    grantFreeBlackSoilIfEligible(): void {
        if (this.S.town.free_black_granted) return;
        this.S.town.free_black_granted = true;
        if (this.S.blocks[0].soil_tier < 1) this.S.blocks[0].soil_tier = 1;
        const script: StoryScript = {
            title: 'G土匠 · 免费黑土地翻新',
            location: '山海喵谷 · 第 1 大格',
            lines: StoryData.SOIL_MASTER_DATA.free_black_event,
            choices: [],
            post_lines: [],
        };
        this.emit('story_dialog_requested', script, '');
        this.saveSoon();
        this.emit('state_changed');
    }

    announceRedSoilIfEligible(): void {
        if (this.S.town.red_soil_announced) return;
        this.S.town.red_soil_announced = true;
        const script: StoryScript = {
            title: 'G土匠 · 解锁灵蕴红土',
            location: '灵谷镇 · 灵土坊',
            lines: StoryData.SOIL_MASTER_DATA.unlock_red_event,
            choices: [],
            post_lines: [],
        };
        this.emit('story_dialog_requested', script, '');
        this.saveSoon();
        this.emit('state_changed');
    }

    buyFertilizer(qty = 1): boolean {
        if (this.S.level < GameData.FERTILIZER_UNLOCK_LEVEL) {
            AudioManager.playError();
            this.emit('toast_requested', `Lv.${GameData.FERTILIZER_UNLOCK_LEVEL} 解锁「草木滋养灵肥」`, 'warn');
            return false;
        }
        const n = Math.max(1, qty);
        const cost = GameData.FERTILIZER_DEF.cost * n;
        if (!this.spend(cost)) return false;
        this.S.supplies.fertilizer = (this.S.supplies.fertilizer || 0) + n;
        AudioManager.playBuy();
        this.emit('toast_requested', `购入草木滋养灵肥 ×${n}`, 'ok');
        this.panelDirty = true;
        this.saveSoon();
        this.emit('state_changed');
        return true;
    }

    fertilizePlot(i: number, silent = false): boolean {
        if (i < 0 || i >= GameData.PLOTS_PER_BLOCK) return false;
        if (this.S.level < GameData.FERTILIZER_UNLOCK_LEVEL) {
            if (!silent) this.emit('toast_requested', `Lv.${GameData.FERTILIZER_UNLOCK_LEVEL} 解锁施肥功能`, 'warn');
            return false;
        }
        const p = this.S.plots[i];
        if (p.crop === '' || p.ready || p.fertilized) return false;
        if ((this.S.supplies.fertilizer || 0) <= 0) {
            if (!silent) {
                AudioManager.playError();
                this.emit('toast_requested', '灵肥不足，请到集市「农资补给」购入', 'warn');
            }
            return false;
        }
        this.S.supplies.fertilizer -= 1;
        p.fertilized = true;
        this.emit('floater_requested', 'plot:' + i, '灵肥 +1产量', 'good');
        if (!silent) AudioManager.playPlant();
        this.emit('plot_updated', i);
        this.saveSoon();
        this._emitStateChanged();
        return true;
    }

    fertilizeAll(): void {
        if (this.S.level < GameData.FERTILIZER_UNLOCK_LEVEL) {
            this.emit('toast_requested', `Lv.${GameData.FERTILIZER_UNLOCK_LEVEL} 解锁施肥功能`, 'warn');
            return;
        }
        let cnt = 0;
        this._bulk = true;
        try {
            for (let i = 0; i < GameData.PLOTS_PER_BLOCK; i++) {
                if (this.fertilizePlot(i, true)) cnt++;
            }
        } finally {
            this._bulk = false;
        }
        if (cnt === 0) {
            this.emit('toast_requested', '没有可施肥的作物或灵肥不足', 'info');
        } else {
            AudioManager.playPlant();
            this.emit('toast_requested', `已为 ${cnt} 块灵田施下灵肥！`, 'ok');
            this.emit('state_changed');
        }
    }

    buyPotion(pestId: string, qty = 1): boolean {
        const pdef = GameData.PEST_DEFS[pestId];
        if (!pdef) return false;
        const n = Math.max(1, qty);
        if (!this.spend(pdef.potionCost * n)) return false;
        this.S.supplies[pdef.potion] = (this.S.supplies[pdef.potion] || 0) + n;
        AudioManager.playBuy();
        this.emit('toast_requested', `购入${pdef.potionN} ×${n}`, 'ok');
        this.panelDirty = true;
        this.saveSoon();
        this.emit('state_changed');
        return true;
    }

    curePest(i: number): boolean {
        if (i < 0 || i >= GameData.PLOTS_PER_BLOCK) return false;
        const p = this.S.plots[i];
        const pestId = p.pest;
        const pdef = GameData.PEST_DEFS[pestId];
        if (!pdef) return false;
        if ((this.S.supplies[pdef.potion] || 0) <= 0) {
            AudioManager.playError();
            this.emit('toast_requested', `缺少「${pdef.potionN}」，请去集市农资补给购买`, 'warn');
            return false;
        }
        this.S.supplies[pdef.potion] -= 1;
        p.pest = '';
        AudioManager.playWater();
        this.emit('floater_requested', 'plot:' + i, `驱除${pdef.n}!`, 'ok');
        this.emit('toast_requested', pdef.cured, 'ok');
        this.emit('plot_updated', i);
        this.saveSoon();
        this.emit('state_changed');
        return true;
    }

    plotsOwned(): number {
        return this.S.plots.filter((p) => p.unlocked).length;
    }

    totalPlotsOwned(): number {
        let c = 0;
        for (const blk of this.S.blocks) {
            if (!blk.unlocked) continue;
            for (const p of blk.plots) if (p.unlocked) c++;
        }
        return c;
    }

    unlockedBlockCount(): number {
        return this.S.blocks.filter((b) => b.unlocked).length;
    }

    beastsOwned(): number {
        return GameData.BEASTS.filter((b) => !!this.S.beasts[b.id]?.own).length;
    }

    getOwnedBeasts() {
        return GameData.BEASTS.filter((b) => !!this.S.beasts[b.id]?.own);
    }

    ownBeast(id: string): boolean {
        return !!this.S.beasts[id]?.own;
    }

    isTownUnlocked(): boolean {
        return !!this.S.regions.town || this.S.level >= GameData.TOWN_UNLOCK_LEVEL;
    }

    isChengnanUnlocked(): boolean {
        return !!this.S.regions.chengnan || this.S.level >= GameData.CHENGNAN_UNLOCK_LEVEL;
    }

    isRegionUnlocked(regionId: string): boolean {
        if (regionId === 'dryland') return true;
        if (regionId === 'town') return this.isTownUnlocked();
        if (regionId === 'chengnan') return this.isChengnanUnlocked();
        return false;
    }

    getUnlockedRegions(): string[] {
        return GameData.MAPS.filter((m) => this.isRegionUnlocked(m.id)).map((m) => m.id);
    }

    setActiveRegion(regionId: 'dryland' | 'town' | 'chengnan'): boolean {
        if (!this.isRegionUnlocked(regionId)) {
            const mdef = GameData.getMap(regionId);
            const reqLv = mdef ? mdef.unlock : GameData.TOWN_UNLOCK_LEVEL;
            this.emit('toast_requested', `Lv.${reqLv} 解锁「${mdef ? mdef.n : regionId}」`, 'warn');
            return false;
        }
        if (regionId === this.S.active_region) return true;
        this.S.active_region = regionId;
        if (regionId === 'town') this._onEnterTown();
        else if (regionId === 'dryland') this._onEnterDryland();
        this.emit('region_changed', regionId);
        this.saveSoon();
        return true;
    }

    switchRegionStep(step: number): string {
        const unlocked = this.getUnlockedRegions();
        if (unlocked.length <= 1) {
            this.emit('toast_requested', `Lv.${GameData.TOWN_UNLOCK_LEVEL} 解锁灵谷镇后即可左右切换地图`, 'info');
            return this.S.active_region;
        }
        let idx = unlocked.indexOf(this.S.active_region);
        if (idx < 0) idx = 0;
        const nextIdx = ((idx + step) % unlocked.length + unlocked.length) % unlocked.length;
        const target = unlocked[nextIdx] as 'dryland' | 'town' | 'chengnan';
        this.setActiveRegion(target);
        return target;
    }

    private _onEnterTown(): void {
        const vc = (this.S.town.visit_count || 0) + 1;
        this.S.town.visit_count = vc;
        this.checkTownShopUnlocks();
        const triggered = this.S.town.special_triggered;
        for (const ev of GameData.TOWN_VISIT_EVENTS) {
            if (vc >= ev.visitTrigger && !triggered.includes(ev.id)) {
                triggered.push(ev.id);
                const hdef = StoryData.getHeroine(ev.npcId);
                if (hdef) {
                    AudioManager.playQuest();
                    this.emit('story_dialog_requested', hdef.acts[1], `heroine:${ev.npcId}:act1`);
                } else {
                    this.emit('town_special_npc_triggered', ev);
                }
                this.saveSoon();
                break;
            }
        }
    }

    private _onEnterDryland(): void {
        for (const hid of GameStateImpl.HEROINE_IDS) {
            const hs = this.S.story[hid] as HeroineState;
            if (hs.act === 3 && hs.gift2_done) {
                const hdef = StoryData.getHeroine(hid);
                if (hdef) {
                    AudioManager.playQuest();
                    this.emit('story_dialog_requested', hdef.acts[4], `heroine:${hid}:act4`);
                    break;
                }
            }
        }
    }

    getTimePeriod(): 'morning' | 'day' | 'evening' {
        const ratio = (this.S.dayT || 0) / GameData.DAY_LEN;
        if (ratio < 0.33) return 'morning';
        if (ratio < 0.68) return 'day';
        return 'evening';
    }

    triggerPrologueIfNeeded(): void {
        if (!this.S || !this.S.story) return;
        if (!this.S.story.prologue_done) {
            this.emit('story_dialog_requested', StoryData.PROLOGUE, 'prologue');
        }
    }

    talkToSoilMaster(): void {
        const period = this.getTimePeriod();
        let text = '';
        if (Math.random() < 0.45) {
            text = StoryData.SOIL_MASTER_DATA.greetings[period] || StoryData.SOIL_MASTER_DATA.greetings.day;
        } else {
            const idle: string[] = StoryData.SOIL_MASTER_DATA.idle;
            text = idle[Math.floor(Math.random() * idle.length)];
        }
        this.emit('story_dialog_requested', {
            title: 'G土匠 · 灵土坊',
            location: '灵谷镇',
            lines: [{ speaker: 'G土匠', action: '拍去衣摆浮土，温和一笑', text }],
            choices: [],
            post_lines: [],
        }, '');
    }

    talkToTownNpc(npcKey: string): void {
        const ndef = StoryData.TOWN_NPC_POOL[npcKey];
        if (!ndef) return;
        const period = this.getTimePeriod();
        const vc = this.S.town.visit_count || 0;
        const rumors = ndef.rumors || {};
        let picked: any = null;
        if (Object.keys(rumors).length > 0 && Math.random() < 0.35) {
            if (vc >= 5 && vc <= 9 && rumors.chen_qianqian) picked = rumors.chen_qianqian;
            else if (vc >= 9 && rumors.qinghe) picked = rumors.qinghe;
            else if (rumors.chen_qianqian) picked = rumors.chen_qianqian;
        }
        if (!picked) {
            if (Math.random() < 0.45) picked = ndef.greetings[period] || ndef.greetings.day;
            else picked = ndef.chats[Math.floor(Math.random() * ndef.chats.length)];
        }
        this.emit('story_dialog_requested', {
            title: `${ndef.place} · ${ndef.name}`,
            location: '灵谷镇',
            lines: [{ speaker: ndef.name, action: picked.action || '', text: picked.text || '' }],
            choices: [],
            post_lines: [],
        }, '');
    }

    interactHeroineInTown(heroineId: string): void {
        if (!GameStateImpl.HEROINE_IDS.includes(heroineId)) return;
        const hdef = StoryData.getHeroine(heroineId);
        if (!hdef) return;
        const hs = this.S.story[heroineId] as HeroineState;
        const act = hs.act || 0;
        if (act === 1) {
            this.emit('story_dialog_requested', hdef.acts[2], `heroine:${heroineId}:act2`);
        } else if (act === 2) {
            if (hs.gift1_done) {
                this.emit('story_dialog_requested', hdef.acts[3], `heroine:${heroineId}:act3`);
            } else {
                const wl = hdef.waiting[2][Math.floor(Math.random() * hdef.waiting[2].length)];
                this.emit('story_dialog_requested', { title: hdef.name, location: '灵谷镇 · 镇子旅社', lines: [wl], choices: [], post_lines: [] }, '');
            }
        } else if (act === 3) {
            if (hs.gift2_done) {
                this.emit('story_dialog_requested', {
                    title: hdef.name, location: '灵谷镇',
                    lines: [{ speaker: hdef.name, action: '笑意温和', text: '过会儿我就顺着青石小路去你主谷灵田串门，回院子里见呀！' }],
                    choices: [], post_lines: [],
                }, '');
            } else {
                const wl3 = hdef.waiting[3][Math.floor(Math.random() * hdef.waiting[3].length)];
                this.emit('story_dialog_requested', { title: hdef.name, location: '灵谷镇 · 水月茶肆', lines: [wl3], choices: [], post_lines: [] }, '');
            }
        } else if (act >= 4) {
            const cl = hdef.stage1_chats[Math.floor(Math.random() * hdef.stage1_chats.length)];
            this.emit('story_dialog_requested', { title: hdef.name, location: '灵谷镇 · 水月茶肆', lines: [cl], choices: [], post_lines: [] }, '');
        }
    }

    interactHeroineAtHome(heroineId: string): void {
        if (!GameStateImpl.HEROINE_IDS.includes(heroineId)) return;
        const hdef = StoryData.getHeroine(heroineId);
        if (!hdef) return;
        const hs = this.S.story[heroineId] as HeroineState;
        const act = hs.act || 0;
        if (act === 3 && hs.gift2_done) {
            this.emit('story_dialog_requested', hdef.acts[4], `heroine:${heroineId}:act4`);
            return;
        }
        if (act === 4) {
            const rvCnt = hs.revisit_count || 0;
            if (rvCnt >= 3) {
                this.emit('story_dialog_requested', hdef.acts[5], `heroine:${heroineId}:act5`);
                return;
            }
            const group = hdef.revisits[rvCnt % hdef.revisits.length];
            this.emit('story_dialog_requested', {
                title: `${hdef.name}来访 · 暖木庭院`,
                location: '主谷灵田',
                lines: group,
                choices: [],
                post_lines: [],
            }, `heroine:${heroineId}:revisit`);
            return;
        }
        if (act >= 5) {
            const cl = hdef.stage1_chats[Math.floor(Math.random() * hdef.stage1_chats.length)];
            this.emit('story_dialog_requested', { title: `${hdef.name} · 暖木庭院`, location: '主谷灵田', lines: [cl], choices: [], post_lines: [] }, '');
        }
    }

    openGiftPicker(heroineId: string): void {
        if (!GameStateImpl.HEROINE_IDS.includes(heroineId)) return;
        this.emit('gift_picker_requested', heroineId);
    }

    giftItemToHeroine(heroineId: string, itemId: string): boolean {
        if (!GameStateImpl.HEROINE_IDS.includes(heroineId)) return false;
        const hdef = StoryData.getHeroine(heroineId);
        if (!hdef || !this.ITEMS[itemId]) return false;
        const have = this.S.inv[itemId] || 0;
        if (have <= 0) {
            this.emit('toast_requested', '仓库里暂无这件物品', 'info');
            return false;
        }
        const hs = this.S.story[heroineId] as HeroineState;
        const act = hs.act || 0;
        let needCat = '';
        if (act === 2 && !hs.gift1_done) needCat = hdef.gift_categories[2];
        else if (act === 3 && !hs.gift2_done) needCat = hdef.gift_categories[3];

        if (!needCat) {
            const cl = hdef.stage1_chats[Math.floor(Math.random() * hdef.stage1_chats.length)];
            this.emit('story_dialog_requested', { title: hdef.name, location: '灵谷镇', lines: [cl], choices: [], post_lines: [] }, '');
            return false;
        }
        if (!StoryData.itemMatchesCategory(itemId, needCat)) {
            const rl = hdef.refusal[Math.floor(Math.random() * hdef.refusal.length)];
            this.emit('story_dialog_requested', { title: hdef.name, location: '灵谷镇', lines: [rl], choices: [], post_lines: [] }, '');
            return false;
        }
        this.S.inv[itemId] = have - 1;
        hs.hidden_affection += 25;
        AudioManager.playQuest();
        if (act === 2) {
            hs.gift1_done = true;
            hs.act = Math.max(hs.act, 3);
            this.saveSoon();
            this.emit('state_changed');
            this.emit('story_dialog_requested', hdef.acts[3], `heroine:${heroineId}:act3`);
        } else {
            hs.gift2_done = true;
            this.saveSoon();
            this.emit('state_changed');
            this.emit('story_dialog_requested', {
                title: hdef.name, location: '灵谷镇',
                lines: [{ speaker: hdef.name, action: '郑重收好，眼底满是感激', text: '多谢你费心炼制！等我把这服药用稳了，一定亲自去你主谷灵田看望你！' }],
                choices: [], post_lines: [],
            }, '');
        }
        return true;
    }

    completeStoryTag(tag: string): void {
        if (!tag) return;
        if (tag === 'prologue') {
            if (this.S.story.prologue_done) return;
            this.S.story.prologue_done = true;
            AudioManager.playQuest();
            this.emit('toast_requested', 'D掌柜送来了种子与农具，点击灵田开始照料吧！', 'ok');
            this.saveSoon();
            this.emit('state_changed');
            return;
        }
        if (tag.startsWith('heroine:')) {
            const parts = tag.split(':');
            if (parts.length >= 3) {
                const hid = parts[1];
                if (!GameStateImpl.HEROINE_IDS.includes(hid)) return;
                const ev = parts[2];
                const hs = this.S.story[hid] as HeroineState;
                if (!Array.isArray(hs.done_tags)) hs.done_tags = [];
                if (ev !== 'revisit' && hs.done_tags.includes(ev)) return;

                if (ev === 'act1') {
                    hs.act = Math.max(hs.act, 1);
                    hs.hidden_affection += 10;
                    hs.done_tags.push(ev);
                } else if (ev === 'act2') {
                    hs.act = Math.max(hs.act, 2);
                    hs.hidden_affection += 10;
                    hs.done_tags.push(ev);
                } else if (ev === 'act3') {
                    hs.act = Math.max(hs.act, 3);
                    hs.hidden_affection += 15;
                    hs.done_tags.push(ev);
                } else if (ev === 'act4') {
                    hs.act = Math.max(hs.act, 4);
                    hs.hidden_affection += 20;
                    hs.done_tags.push(ev);
                } else if (ev === 'revisit') {
                    hs.revisit_count += 1;
                    hs.hidden_affection += 15;
                } else if (ev === 'act5') {
                    hs.act = Math.max(hs.act, 5);
                    hs.stage1_complete = true;
                    hs.hidden_affection += 30;
                    hs.done_tags.push(ev);
                    if (hid === 'chen_qianqian') {
                        this.S.auto.harvest = true;
                        this.emit('toast_requested', '陈芊芊已解锁「自动收割」！第 1 大格黑土地翻新即将开始～', 'ok');
                        this.grantFreeBlackSoilIfEligible();
                    } else if (hid === 'qinghe') {
                        this.S.auto.water = true;
                        this.emit('toast_requested', '青禾已解锁「自动浇水」啦！', 'ok');
                    }
                }
                this.saveSoon();
                this.emit('state_changed');
            }
        }
    }

    getActiveHomeVisitors(): string[] {
        const out: string[] = [];
        if (!this.S || !this.S.story) return out;
        for (const hid of GameStateImpl.HEROINE_IDS) {
            const hs = this.S.story[hid] as HeroineState;
            if (hs && (hs.act >= 4 || (hs.act === 3 && hs.gift2_done))) out.push(hid);
        }
        return out;
    }

    paddyPlotsOwned(): number {
        return this.S.paddy_plots.filter((p) => p.unlocked).length;
    }

    private _reqProgressValue(reqKind: string): number {
        if (reqKind === 'harvests') return this.S.stats.harvests;
        if (reqKind === 'sale_crop') return this.S.town.sales_by_kind.crop || 0;
        if (reqKind === 'sale_good') return this.S.town.sales_by_kind.good || 0;
        if (reqKind === 'sale_beast') return this.S.town.sales_by_kind.beast || 0;
        return 0;
    }

    getTownShopReqStatus(shopId: string) {
        const sh = GameData.getTownShop(shopId);
        if (!sh || sh.hidden) {
            return { cur: 0, need: 1, req_lv: 6, req_kind: 'harvests', unlocked: this.isTownShopUnlocked(shopId) };
        }
        const reqLv = sh.reqLv || 6;
        const reqKind = sh.reqKind || 'harvests';
        const reqNeed = sh.reqNeed || 1;
        const cur = this._reqProgressValue(reqKind);
        const unlocked = this.S.level >= reqLv && cur >= reqNeed;
        return { cur, need: reqNeed, req_lv: reqLv, req_kind: reqKind, unlocked };
    }

    isTownShopUnlocked(shopId: string): boolean {
        if (!this.isTownUnlocked()) return false;
        const sh = GameData.getTownShop(shopId);
        if (!sh) return false;
        if (sh.hidden) return !!this.S.town.hidden_unlocked[shopId];
        return this.getTownShopReqStatus(shopId).unlocked;
    }

    checkTownShopUnlocks(): void {
        if (!this.isTownUnlocked()) return;
        for (const sh of GameData.TOWN_SHOPS) {
            if (sh.hidden) continue;
            if (this.S.town.shop_opened[sh.id]) continue;
            if (this.isTownShopUnlocked(sh.id)) {
                this.S.town.shop_opened[sh.id] = true;
                this.emit('banner_requested', `新店铺开张 · ${sh.n}`, sh.openTip || '');
                AudioManager.playQuest();
                this.emit('town_shop_unlocked', sh.id);
                this.saveSoon();
            }
        }
    }

    priceOf(id: string): number {
        const it = this.ITEMS[id];
        if (!it) return 1;
        let p = it.base;
        if (it.kind === 'crop') p *= this.S.mods[id] || 1.0;
        if (this.ownBeast('jiuwei')) p *= 1.1;
        return Math.max(1, Math.round(p));
    }

    addGold(n: number, path = ''): void {
        this.S.gold += n;
        if (path) {
            this.S.stats.byPath[path] = (this.S.stats.byPath[path] || 0) + n;
            if (path !== 'quest') this.S.stats.earned += n;
        }
    }

    spend(n: number): boolean {
        if (this.S.gold < n) {
            AudioManager.playError();
            this.emit('shake_requested', 'gold');
            this.emit('toast_requested', '金币不足，先去出售货物吧', 'bad');
            return false;
        }
        this.S.gold -= n;
        return true;
    }

    redeemCode(rawCode: string): { ok: boolean; msg: string; gold?: number } {
        const code = rawCode.trim().toUpperCase();
        if (!code) {
            AudioManager.playError();
            return { ok: false, msg: '请输入兑换码' };
        }
        const cfg = GameData.REDEEM_CODES[code];
        if (!cfg) {
            AudioManager.playError();
            return { ok: false, msg: '兑换码无效，请检查拼写' };
        }
        if (!cfg.repeatable && this.S.redeemed_codes.includes(code)) {
            AudioManager.playError();
            return { ok: false, msg: '该兑换码已领取过啦' };
        }
        if (cfg.gold > 0) this.addGold(cfg.gold);
        if (!cfg.repeatable) this.S.redeemed_codes.push(code);
        AudioManager.playSell();
        this.emit('fly_coin_requested', 'panel', 5);
        const msg = `兑换成功！获得 ${GameData.fmtNum(cfg.gold)} 金币（${cfg.label}）`;
        this.emit('toast_requested', msg, 'ok');
        this.saveSoon();
        this.emit('state_changed');
        return { ok: true, msg, gold: cfg.gold };
    }

    addXp(n: number): void {
        if (n <= 0) return;
        this.S.xp += n;
        while (this.S.level < GameData.MAX_LEVEL && this.S.xp >= GameData.xpNeed(this.S.level)) {
            this.S.xp -= GameData.xpNeed(this.S.level);
            this.S.level += 1;
            this._onLevelUp();
        }
        if (this.S.level >= GameData.MAX_LEVEL) {
            this.S.xp = Math.min(this.S.xp, GameData.xpNeed(GameData.MAX_LEVEL));
        }
    }

    private _onLevelUp(): void {
        const lv = this.S.level;
        const names: string[] = [];
        if (lv === GameData.FERTILIZER_UNLOCK_LEVEL) {
            names.push('农资·草木滋养灵肥（产量+1）');
            this.S.supplies.fertilizer = (this.S.supplies.fertilizer || 0) + 3;
            this.emit('toast_requested', GameData.FERTILIZER_DEF.unlockTip, 'ok');
        }
        if (lv >= GameData.TOWN_UNLOCK_LEVEL && !this.S.regions.town) {
            this.S.regions.town = true;
            names.push('新区域·灵谷镇（G土匠/阶梯店铺/奇遇）');
            this.emit('region_unlocked', 'town');
        }
        if (lv >= GameData.CHENGNAN_UNLOCK_LEVEL && !this.S.regions.chengnan) {
            this.S.regions.chengnan = true;
            names.push('新区域·城南荒田（36块水田·水系作物/灵兽）');
            this.emit('region_unlocked', 'chengnan');
        }
        for (const c of GameData.CROPS) {
            if (c.unlock === lv) {
                names.push(c.n + '种子');
                this.S.newTab.market = true;
            }
        }
        for (const f of GameData.FACS) {
            if (f.unlock === lv) {
                names.push(f.n);
                this.S.newTab.work = true;
            }
        }
        for (const b of GameData.BEASTS) {
            if (b.unlock === lv) {
                names.push('异兽·' + b.n);
                this.S.newTab.beast = true;
            }
        }
        for (const k of Object.keys(GameData.TOOLS)) {
            const gates = GameData.TOOLS[k].gate;
            gates.forEach((g, idx) => {
                if (g === lv) names.push(GameData.TOOLS[k].n + 'Lv' + (idx + 2));
            });
        }
        const bonus = lv * 30;
        this.addGold(bonus, '');
        const sub = (names.length > 0 ? '解锁：' + names.join(' · ') : '山谷声望提升') + ` · 奖励 ${bonus} 金币`;
        this.emit('banner_requested', `升级！Lv.${lv}`, sub);
        this.emit('confetti_requested', 36);
        AudioManager.playLevel();
        this.checkTownShopUnlocks();
        this.panelDirty = true;
        this.saveSoon();
        this._emitStateChanged();
    }

    plant(i: number): void {
        if (i < 0 || i >= GameData.PLOTS_PER_BLOCK) return;
        const p = this.S.plots[i];
        if (!p.unlocked || p.crop !== '') return;
        const sel = this.S.sel;
        const c = GameData.getCrop(sel);
        if (!c) return;
        if (c.terrain !== 'dryland') {
            this.emit('toast_requested', `「${c.n}」为水系作物，请前往城南荒田水田种植`, 'warn');
            return;
        }
        if (this.S.level < c.unlock) {
            this.emit('toast_requested', '该作物尚未解锁', 'warn');
            return;
        }
        if ((this.S.seeds[sel] || 0) <= 0) {
            AudioManager.playError();
            this.emit('toast_requested', `「${c.n}」种子不足，去集市补货吧`, 'warn');
            return;
        }
        this.S.seeds[sel] -= 1;
        p.crop = sel;
        p.t = 0;
        p.need = c.grow;
        p.watered = this.S.weather === 'rainy';
        p.ready = false;
        p.fertilized = false;
        p.pest = '';
        this.S.stats.planted += 1;
        AudioManager.playPlant();
        this.emit('burst_requested', 'plot:' + i, '#8BCF63', 5);
        this.emit('plot_updated', i);
        this.saveSoon();
        this.emit('state_changed');
    }

    private _waterBlockPlot(bi: number, i: number, silent = false): boolean {
        if (bi < 0 || bi >= GameData.BLOCK_COUNT || i < 0 || i >= GameData.PLOTS_PER_BLOCK) return false;
        const p = this.S.blocks[bi].plots[i];
        if (p.crop === '' || p.ready || p.watered) return false;
        const lv = this.S.tools.shui;
        const pct = GameData.TOOLS.shui.eff[lv - 1] / 100.0;
        const remain = p.need - p.t;
        p.t += remain * pct;
        p.watered = true;
        if (bi === this.S.active_block) {
            this.emit('floater_requested', 'plot:' + i, `-${Math.round(pct * 100)}% 时间`, 'water');
            this.emit('plot_updated', i);
        }
        if (!silent) AudioManager.playWater();
        this.saveSoon();
        return true;
    }

    water(i: number, silent = false): boolean {
        return this._waterBlockPlot(this.S.active_block, i, silent);
    }

    private _harvestBlockPlot(bi: number, i: number, silent = false): void {
        if (bi < 0 || bi >= GameData.BLOCK_COUNT || i < 0 || i >= GameData.PLOTS_PER_BLOCK) return;
        const blk = this.S.blocks[bi];
        const p = blk.plots[i];
        if (p.crop === '' || !p.ready) return;
        const cid = p.crop;
        const c = GameData.getCrop(cid);
        if (!c) return;
        const lv = this.S.tools.lian;
        const tier = Math.max(0, Math.min(2, blk.soil_tier || 0));
        const soilBonus = GameData.SOIL_TIERS[tier].yieldBonus;
        const fertBonus = p.fertilized ? 1 : 0;
        let n = GameData.TOOLS.lian.eff[lv - 1] + soilBonus + fertBonus;
        let dbl = false;
        if (this.ownBeast('dangkang') && Math.random() < 0.2) {
            n *= 2;
            dbl = true;
        }
        this.S.inv[cid] = (this.S.inv[cid] || 0) + n;
        this.S.crop_harvested[cid] = (this.S.crop_harvested[cid] || 0) + n;
        this.S.stats.harvests += 1;
        this.addXp(c.xp);
        if (bi === this.S.active_block) {
            this.emit('floater_requested', 'plot:' + i, `+${n} ${c.n}`, 'good');
            this.emit('burst_requested', 'plot:' + i, c.col, 8);
            if (dbl) this.emit('floater_requested', 'plot:' + i, '当康祝福 · 双倍!', 'crit');
        }
        if (!silent) AudioManager.playHarvest();
        p.crop = '';
        p.t = 0;
        p.need = 0;
        p.watered = false;
        p.ready = false;
        p.fertilized = false;
        p.pest = '';
        if (!this._bulk) this.checkTownShopUnlocks();
        if (bi === this.S.active_block) this.emit('plot_updated', i);
        this.panelDirty = true;
        this.saveSoon();
        this._emitStateChanged();
    }

    harvest(i: number, silent = false): void {
        this._harvestBlockPlot(this.S.active_block, i, silent);
    }

    waterAll(): void {
        let cnt = 0;
        for (let i = 0; i < GameData.PLOTS_PER_BLOCK; i++) {
            if (this.water(i, true)) cnt++;
        }
        if (cnt === 0) this.emit('toast_requested', '没有需要浇水的作物', 'info');
        else {
            AudioManager.playWater();
            this.emit('toast_requested', `灵雨壶洒过 ${cnt} 块田`, 'ok');
        }
    }

    harvestAll(): void {
        if (this.S.tools.lian < 2) {
            AudioManager.playError();
            this.emit('toast_requested', '玉镰升到 Lv.2 解锁一键收获（建设页）', 'warn');
            return;
        }
        let cnt = 0;
        this._bulk = true;
        try {
            for (let i = 0; i < GameData.PLOTS_PER_BLOCK; i++) {
                if (this.S.plots[i].ready) {
                    this.harvest(i, true);
                    cnt++;
                }
            }
        } finally {
            this._bulk = false;
        }
        if (cnt === 0) this.emit('toast_requested', '还没有成熟的作物', 'info');
        else {
            this.checkTownShopUnlocks();
            AudioManager.playHarvest();
            this.emit('state_changed');
        }
    }

    unlockPlot(i: number): void {
        if (i < 0 || i >= GameData.PLOTS_PER_BLOCK || this.S.active_block !== 0) return;
        const idx = i - 4;
        if (idx < 0 || idx >= GameData.LAND_COSTS.length) return;
        if (!this.spend(GameData.LAND_COSTS[idx])) return;
        this.S.plots[i].unlocked = true;
        AudioManager.playBuy();
        this.emit('burst_requested', 'plot:' + i, '#F6C445', 9);
        this.emit('floater_requested', 'plot:' + i, '新田开垦!', 'crit');
        this.emit('toast_requested', `第 1 大格灵田扩建至 ${this.plotsOwned()}/${GameData.PLOTS_PER_BLOCK}`, 'ok');
        this.emit('plot_updated', i);
        this.panelDirty = true;
        this.saveSoon();
        this.emit('state_changed');
    }

    unlockPaddyPlot(i: number): boolean {
        if (!this.isChengnanUnlocked()) {
            this.emit('toast_requested', `Lv.${GameData.CHENGNAN_UNLOCK_LEVEL} 解锁城南荒田（36块水田）`, 'warn');
            return false;
        }
        if (i < 0 || i >= GameData.PADDY_PLOT_COUNT) return false;
        if (this.S.paddy_plots[i].unlocked) return false;
        const cost = GameData.paddyPlotCost(this.paddyPlotsOwned());
        if (!this.spend(cost)) return false;
        this.S.paddy_plots[i].unlocked = true;
        AudioManager.playBuy();
        this.emit('toast_requested', `城南水田扩建至 ${this.paddyPlotsOwned()}/${GameData.PADDY_PLOT_COUNT}`, 'ok');
        this.emit('paddy_plot_updated', i);
        this.panelDirty = true;
        this.saveSoon();
        this.emit('state_changed');
        return true;
    }

    plantPaddy(i: number, cropId = ''): boolean {
        if (!this.isChengnanUnlocked() || i < 0 || i >= GameData.PADDY_PLOT_COUNT) return false;
        const p = this.S.paddy_plots[i];
        if (!p.unlocked || p.crop !== '') return false;
        const sel = cropId || this.S.sel_water || 'qingping';
        const c = GameData.getCrop(sel);
        if (!c || c.terrain !== 'water') {
            this.emit('toast_requested', '城南水田仅可种植水系灵草', 'warn');
            return false;
        }
        if (this.S.level < c.unlock) {
            this.emit('toast_requested', `Lv.${c.unlock} 解锁水系作物「${c.n}」`, 'warn');
            return false;
        }
        if ((this.S.seeds[sel] || 0) <= 0) {
            AudioManager.playError();
            this.emit('toast_requested', `「${c.n}」种子不足，去集市或灵谷镇补货吧`, 'warn');
            return false;
        }
        this.S.seeds[sel] -= 1;
        p.crop = sel;
        p.t = 0;
        p.need = c.grow;
        p.watered = true;
        p.ready = false;
        this.S.stats.planted += 1;
        AudioManager.playPlant();
        this.emit('paddy_plot_updated', i);
        this.saveSoon();
        this.emit('state_changed');
        return true;
    }

    harvestPaddy(i: number, silent = false): boolean {
        if (!this.isChengnanUnlocked() || i < 0 || i >= GameData.PADDY_PLOT_COUNT) return false;
        const p = this.S.paddy_plots[i];
        if (p.crop === '' || !p.ready) return false;
        const cid = p.crop;
        const c = GameData.getCrop(cid);
        if (!c) return false;
        const lv = this.S.tools.lian;
        let n = GameData.TOOLS.lian.eff[lv - 1];
        let dbl = false;
        if (this.ownBeast('wenyao') && Math.random() < 0.25) {
            n *= 2;
            dbl = true;
        } else if (this.ownBeast('dangkang') && Math.random() < 0.2) {
            n *= 2;
            dbl = true;
        }
        this.S.inv[cid] = (this.S.inv[cid] || 0) + n;
        this.S.crop_harvested[cid] = (this.S.crop_harvested[cid] || 0) + n;
        this.S.stats.harvests += 1;
        this.addXp(c.xp);
        if (!this._bulk) {
            this.emit('floater_requested', 'paddy:' + i, `+${n} ${c.n}`, 'good');
            this.emit('burst_requested', 'paddy:' + i, c.col, 6);
            if (dbl) this.emit('floater_requested', 'paddy:' + i, '水灵祝福 · 双倍!', 'crit');
        }
        if (!silent) {
            AudioManager.playHarvest();
            if (dbl) this.emit('toast_requested', `水系灵兽祝福！收获双倍 ${c.n} ×${n}`, 'ok');
        }
        p.crop = '';
        p.t = 0;
        p.need = 0;
        p.ready = false;
        if (!this._bulk) {
            this.checkTownShopUnlocks();
            this.checkHiddenShopUnlocks();
        }
        this.emit('paddy_plot_updated', i);
        this.panelDirty = true;
        this.saveSoon();
        this._emitStateChanged();
        return true;
    }

    harvestAllPaddy(): void {
        if (this.S.tools.lian < 2) {
            AudioManager.playError();
            this.emit('toast_requested', '玉镰升到 Lv.2 解锁一键收获（建设页）', 'warn');
            return;
        }
        let cnt = 0;
        this._bulk = true;
        try {
            for (let i = 0; i < GameData.PADDY_PLOT_COUNT; i++) {
                if (this.S.paddy_plots[i].ready && this.harvestPaddy(i, true)) cnt++;
            }
        } finally {
            this._bulk = false;
        }
        if (cnt === 0) this.emit('toast_requested', '城南水田还没有成熟的水系灵草', 'info');
        else {
            this.checkTownShopUnlocks();
            this.checkHiddenShopUnlocks();
            AudioManager.playHarvest();
            this.emit('toast_requested', `一键收获 ${cnt} 块水田！`, 'ok');
            this.emit('state_changed');
        }
    }

    petBeast(bid: string): void {
        const bdef = GameData.getBeast(bid);
        if (!bdef || !this.ownBeast(bid)) return;
        this.emit('beast_bubble_requested', bid, bdef.lines[Math.floor(Math.random() * bdef.lines.length)]);
        this.emit('floater_requested', 'beast:' + bid, '♥ 呼噜呼噜～', 'crit');
        this.emit('beast_pop_requested', bid);
        this.emit('beast_petted', bid);
        AudioManager.playChirp();
    }

    checkHiddenShopUnlocks(): void {
        if (!this.isTownUnlocked()) return;
        for (const sh of GameData.TOWN_SHOPS) {
            if (!sh.hidden) continue;
            if (this.S.town.hidden_unlocked[sh.id]) continue;
            const reqCrop = sh.unlockCrop || '';
            const reqNeed = sh.unlockNeed || 1;
            if (reqCrop && (this.S.crop_harvested[reqCrop] || 0) >= reqNeed) {
                this.S.town.hidden_unlocked[sh.id] = true;
                const npc = GameData.getTownNpc(sh.npc);
                this.emit('banner_requested', `隐藏店铺开启！${sh.n}`, `${npc ? npc.n : '神秘掌柜'} 闻讯而来 · ${sh.desc}`);
                this.emit('confetti_requested', 30);
                AudioManager.playQuest();
                this.emit('town_shop_unlocked', sh.id);
                this.saveSoon();
            }
        }
    }

    townShopAccepts(shopId: string, itemId: string): boolean {
        const sh = GameData.getTownShop(shopId);
        const it = this.ITEMS[itemId];
        if (!sh || !it) return false;
        if (sh.acceptItems.length > 0) return sh.acceptItems.includes(itemId);
        return sh.acceptKinds.includes(it.kind);
    }

    townPriceOf(shopId: string, itemId: string): number {
        const sh = GameData.getTownShop(shopId);
        const it = this.ITEMS[itemId];
        if (!sh || !it) return this.priceOf(itemId);
        let p = this.priceOf(itemId) * sh.priceMul;
        const isWater = it.element === 'water';
        if (this.ownBeast('yingyu') && (isWater || sh.hidden)) p *= 1.15;
        const aff = this.S.town.npc_affinity[sh.npc] || 0;
        p *= 1.0 + Math.min(0.15, aff * 0.001);
        return Math.max(1, Math.round(p));
    }

    private _recordSaleKind(kind: string, n: number): void {
        if (kind in this.S.town.sales_by_kind) {
            this.S.town.sales_by_kind[kind] += n;
        }
        this.checkTownShopUnlocks();
    }

    sellToTownShop(shopId: string, itemId: string, qty = 1): number {
        if (!this.isTownShopUnlocked(shopId)) {
            this.emit('toast_requested', '该灵谷镇店铺尚未开张', 'warn');
            return 0;
        }
        if (!this.townShopAccepts(shopId, itemId)) {
            this.emit('toast_requested', '该店铺不收购此货物', 'warn');
            return 0;
        }
        const have = this.S.inv[itemId] || 0;
        if (have <= 0) {
            this.emit('toast_requested', '仓库里没有这件货物', 'info');
            return 0;
        }
        const n = Math.min(have, Math.max(1, qty));
        const total = this.townPriceOf(shopId, itemId) * n;
        this.S.inv[itemId] = have - n;
        this.S.stats.sold += n;
        this.S.town.total_sales += n;
        const sh = GameData.getTownShop(shopId)!;
        if (sh.npc) this.S.town.npc_affinity[sh.npc] = (this.S.town.npc_affinity[sh.npc] || 0) + n;
        this.addGold(total, 'town');
        this.addXp(Math.max(1, Math.floor(total / 22.0)));
        this._recordSaleKind(this.ITEMS[itemId].kind, n);
        AudioManager.playSell();
        this.emit('town_trade_completed', shopId, itemId, n, total);
        this.emit('toast_requested', `在「${sh.n}」售出 ${this.ITEMS[itemId].n} ×${n}，进账 ${GameData.fmtNum(total)} 金币`, 'ok');
        this.panelDirty = true;
        this.saveSoon();
        this.emit('state_changed');
        return total;
    }

    sellItem(id: string, sellAll: boolean): void {
        const have = this.S.inv[id] || 0;
        if (have <= 0) {
            this.emit('toast_requested', '仓库里没有这件货物', 'info');
            return;
        }
        const n = sellAll ? have : 1;
        const total = this.priceOf(id) * n;
        this.S.inv[id] = have - n;
        this.S.stats.sold += n;
        const kind = this.ITEMS[id].kind;
        const path = kind === 'crop' ? 'raw' : (kind === 'good' ? 'good' : 'beast');
        this.addGold(total, path);
        this.addXp(Math.max(1, Math.floor(total / 25.0)));
        this._recordSaleKind(kind, n);
        AudioManager.playSell();
        this.emit('floater_requested', 'gold', `+${GameData.fmtNum(total)}`, 'crit');
        this.emit('fly_coin_requested', 'panel', Math.max(2, Math.min(5, n)));
        this.panelDirty = true;
        this.saveSoon();
        this.emit('state_changed');
    }

    sellEverything(): void {
        let total = 0;
        let cnt = 0;
        for (const id of GameData.INV_ORDER) {
            const n = this.S.inv[id] || 0;
            if (n > 0) {
                const kind = this.ITEMS[id].kind;
                const v = this.priceOf(id) * n;
                total += v;
                cnt += n;
                this.S.inv[id] = 0;
                const path = kind === 'crop' ? 'raw' : (kind === 'good' ? 'good' : 'beast');
                this.addGold(v, path);
                if (kind in this.S.town.sales_by_kind) {
                    this.S.town.sales_by_kind[kind] += n;
                }
            }
        }
        if (cnt === 0) {
            this.emit('toast_requested', '仓库空空，先去收获吧～', 'info');
            return;
        }
        this.S.stats.sold += cnt;
        this.addXp(Math.max(1, Math.floor(total / 25.0)));
        this.checkTownShopUnlocks();
        AudioManager.playSell();
        this.emit('floater_requested', 'gold', `+${GameData.fmtNum(total)}`, 'crit');
        this.emit('fly_coin_requested', 'panel', 5);
        this.emit('toast_requested', `售出 ${cnt} 件货物，进账 ${GameData.fmtNum(total)} 金币`, 'ok');
        this.panelDirty = true;
        this.saveSoon();
        this.emit('state_changed');
    }

    buySeed(id: string, qty: number): void {
        const c = GameData.getCrop(id);
        if (!c) return;
        if (this.S.level < c.unlock) {
            AudioManager.playError();
            this.emit('toast_requested', `Lv.${c.unlock} 解锁「${c.n}」`, 'warn');
            return;
        }
        if (!this.spend(c.seed * qty)) return;
        this.S.seeds[id] = (this.S.seeds[id] || 0) + qty;
        AudioManager.playBuy();
        this.emit('toast_requested', `购买 ${c.n} 种子 ×${qty}`, 'ok');
        this.panelDirty = true;
        this.saveSoon();
        this.emit('state_changed');
    }

    hasFacInputs(fdef: { inp: Record<string, number> }): boolean {
        for (const k of Object.keys(fdef.inp)) {
            if ((this.S.inv[k] || 0) < fdef.inp[k]) return false;
        }
        return true;
    }

    buyFac(id: string): void {
        const fdef = GameData.getFac(id);
        if (!fdef) return;
        const f = this.S.facs[id];
        if (f.own) return;
        if (this.S.level < fdef.unlock) {
            AudioManager.playError();
            this.emit('toast_requested', `Lv.${fdef.unlock} 解锁「${fdef.n}」`, 'warn');
            return;
        }
        if (!this.spend(fdef.cost)) return;
        f.own = true;
        AudioManager.playBuy();
        this.emit('toast_requested', `${fdef.n} 建成！去投入原料吧`, 'ok');
        this.S.newTab.work = false;
        this.panelDirty = true;
        this.saveSoon();
        this.emit('state_changed');
    }

    startFac(id: string): void {
        const fdef = GameData.getFac(id);
        if (!fdef) return;
        const f = this.S.facs[id];
        if (!f.own || f.busy) return;
        if (!this.hasFacInputs(fdef)) {
            AudioManager.playError();
            const lacks = Object.keys(fdef.inp).map((k) => `${this.ITEMS[k].n}×${fdef.inp[k]}`);
            this.emit('toast_requested', '原料不足：' + lacks.join('、'), 'warn');
            return;
        }
        for (const k of Object.keys(fdef.inp)) {
            this.S.inv[k] -= fdef.inp[k];
        }
        f.busy = true;
        f.t = 0;
        const mults = [1.0, 0.75, 0.55];
        f.need = fdef.time * mults[Math.max(0, Math.min(2, f.lv - 1))];
        AudioManager.playClick();
        this.panelDirty = true;
        this.saveSoon();
        this.emit('state_changed');
    }

    private _facComplete(id: string): void {
        const fdef = GameData.getFac(id);
        if (!fdef) return;
        const f = this.S.facs[id];
        let n = 1;
        if (f.lv >= 3 && Math.random() < 0.25) n = 2;
        const outId = fdef.out;
        this.S.inv[outId] = (this.S.inv[outId] || 0) + n;
        this.S.stats.processed += 1;
        if (outId === 'jindan') this.S.stats.jindan += n;
        this.addXp(fdef.xp);
        f.busy = false;
        f.t = 0;
        AudioManager.playDone();
        this.emit('floater_requested', 'gold', `+${n} ${this.ITEMS[outId].n}`, 'good');
        if (n > 1) this.emit('toast_requested', `${fdef.n} 手艺爆发：双倍产出！`, 'ok');
        if (f.lv >= 3 && f.auto && this.hasFacInputs(fdef)) {
            for (const k of Object.keys(fdef.inp)) {
                this.S.inv[k] -= fdef.inp[k];
            }
            f.busy = true;
            f.t = 0;
            f.need = fdef.time * 0.55;
        }
        this.panelDirty = true;
        this.saveSoon();
        this._emitStateChanged();
    }

    upFac(id: string): void {
        const fdef = GameData.getFac(id);
        if (!fdef) return;
        const f = this.S.facs[id];
        if (!f.own || f.lv >= 3 || f.busy) return;
        if (!this.spend(fdef.up[f.lv - 1])) return;
        f.lv += 1;
        AudioManager.playBuy();
        this.emit('toast_requested', `${fdef.n} 升至 Lv.${f.lv}：${f.lv >= 3 ? '解锁自动循环 + 25% 双倍' : '加工提速 25%'}`, 'ok');
        this.panelDirty = true;
        this.saveSoon();
        this.emit('state_changed');
    }

    toggleFacAuto(id: string): void {
        const fdef = GameData.getFac(id);
        if (!fdef) return;
        const f = this.S.facs[id];
        f.auto = !f.auto;
        this.emit('toast_requested', `${fdef.n} 自动循环已${f.auto ? '开启' : '关闭'}`, 'info');
        this.panelDirty = true;
        this.saveSoon();
        this.emit('state_changed');
    }

    adoptBeast(id: string): void {
        const bdef = GameData.getBeast(id);
        if (!bdef) return;
        const b = this.S.beasts[id];
        if (b.own) return;
        if (this.S.level < bdef.unlock) {
            AudioManager.playError();
            this.emit('toast_requested', `Lv.${bdef.unlock} 解锁「${bdef.n}」`, 'warn');
            return;
        }
        if (this.beastsOwned() >= this.S.penSlots) {
            AudioManager.playError();
            this.emit('toast_requested', '兽栏已满，先扩建兽栏（灵兽页）', 'warn');
            return;
        }
        if (!this.spend(bdef.cost)) return;
        b.own = true;
        b.t = 0;
        this.addXp(40);
        AudioManager.playQuest();
        this.emit('confetti_requested', 20);
        this.emit('toast_requested', `${bdef.n} 加入了山谷！${bdef.tag}`, 'ok');
        this.emit('beast_bubble_requested', id, bdef.lines[Math.floor(Math.random() * bdef.lines.length)]);
        this.panelDirty = true;
        this.saveSoon();
        this.emit('state_changed');
    }

    buyPen(): void {
        const slots = this.S.penSlots;
        const maxPen = 2 + GameData.PEN_COSTS.length;
        if (slots >= maxPen) {
            this.emit('toast_requested', '兽栏已是最大规模', 'info');
            return;
        }
        if (!this.spend(GameData.PEN_COSTS[slots - 2])) return;
        this.S.penSlots = slots + 1;
        AudioManager.playBuy();
        this.emit('toast_requested', `兽栏扩建至 ${slots + 1} 个位置`, 'ok');
        this.panelDirty = true;
        this.saveSoon();
        this.emit('state_changed');
    }

    upTool(k: string): void {
        const tdef = GameData.TOOLS[k];
        if (!tdef) return;
        const lv = this.S.tools[k];
        if (lv >= 3) {
            this.emit('toast_requested', '已是最高等级', 'info');
            return;
        }
        const gate = tdef.gate[lv - 1];
        if (this.S.level < gate) {
            AudioManager.playError();
            this.emit('toast_requested', `Lv.${gate} 解锁此次升级`, 'warn');
            return;
        }
        if (!this.spend(tdef.cost[lv - 1])) return;
        this.S.tools[k] = lv + 1;
        AudioManager.playBuy();
        this.emit('toast_requested', `${tdef.n} 升至 Lv.${lv + 1}：${GameData.toolDesc(k, lv + 1)}`, 'ok');
        this.panelDirty = true;
        this.saveSoon();
        this.emit('state_changed');
    }

    questProgress(q: QuestDef): number {
        switch (q.key) {
            case 'harvests': return this.S.stats.harvests;
            case 'earned': return this.S.stats.earned;
            case 'plots': return this.totalPlotsOwned();
            case 'beasts': return this.beastsOwned();
            case 'processed': return this.S.stats.processed;
            case 'sold': return this.S.stats.sold;
            case 'jindan': return this.S.stats.jindan;
            case 'final': return this.S.level >= 10 && this.S.stats.earned >= 20000 ? 1 : 0;
            default: return 0;
        }
    }

    claimQuest(): void {
        const qi = this.S.qi;
        if (qi >= GameData.QUESTS.length) return;
        const q = GameData.QUESTS[qi];
        if (this.questProgress(q) < q.need) {
            AudioManager.playError();
            this.emit('toast_requested', '目标还未完成，继续加油！', 'warn');
            return;
        }
        this.S.qi = qi + 1;
        this.addGold(q.g, 'quest');
        if (q.x > 0) this.addXp(q.x);
        AudioManager.playQuest();
        this.emit('fly_coin_requested', 'panel', 4);
        this.emit('confetti_requested', 22);
        let msg = `目标达成「${q.t}」！奖励 ${q.g} 金币`;
        if (q.x > 0) msg += ` + ${q.x} 经验`;
        this.emit('toast_requested', msg, 'ok');
        if (q.final) {
            this.S.won = true;
            this.emit('game_won');
            this.announceRedSoilIfEligible();
        }
        this.panelDirty = true;
        this.saveSoon();
        this.emit('state_changed');
    }

    getHintText(): string {
        for (const p of this.S.plots) {
            if (p.pest && GameData.PEST_DEFS[p.pest]) {
                const pdef = GameData.PEST_DEFS[p.pest];
                return `有「${pdef.n}」在啃食嫩叶（减速至40%），快用「${pdef.potionN}」驱除！`;
            }
        }
        for (const p of this.S.plots) {
            if (p.ready) return '有作物成熟啦！点击发光的灵田收获～';
        }
        for (const p of this.S.plots) {
            if (p.crop !== '' && !p.ready && !p.watered) {
                const lv = this.S.tools.shui;
                return `点击生长中的作物浇水，立刻缩短 ${GameData.TOOLS.shui.eff[lv - 1]}% 剩余时间`;
            }
        }
        const hasEmpty = this.S.plots.some((p) => p.unlocked && p.crop === '');
        if (hasEmpty && (this.S.seeds[this.S.sel] || 0) <= 0) {
            const c = GameData.getCrop(this.S.sel);
            return `「${c ? c.n : '灵草'}」种子用完了，去右侧集市补货吧`;
        }
        const qi = this.S.qi;
        if (qi < GameData.QUESTS.length && this.questProgress(GameData.QUESTS[qi]) >= GameData.QUESTS[qi].need) {
            return `目标「${GameData.QUESTS[qi].t}」已达成，去目标页领取奖励！`;
        }
        if (this.beastsOwned() < this.S.penSlots) {
            for (const b of GameData.BEASTS) {
                if (!this.S.beasts[b.id].own && this.S.level >= b.unlock && this.S.gold >= b.cost) {
                    return `金币够领养「${b.n}」啦！它会持续为你产出宝贝`;
                }
            }
        }
        for (const f of GameData.FACS) {
            if (!this.S.facs[f.id].own && this.S.level >= f.unlock && this.S.gold >= f.cost) {
                return `可以建造「${f.n}」了：加工能把收益翻近一倍`;
            }
        }
        if (this.S.active_block === 0) {
            for (let i = 4; i < GameData.PLOTS_PER_BLOCK; i++) {
                if (!this.S.plots[i].unlocked && this.S.gold >= GameData.LAND_COSTS[i - 4]) {
                    return '攒够开垦钱啦，点击带锁的田扩大生产';
                }
            }
        }
        return this.flavorLine;
    }
}

export const GameState = new GameStateImpl();
