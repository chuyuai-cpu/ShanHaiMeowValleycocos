export interface SoilTierDef {
    tier: number;
    n: string;
    short: string;
    speedMul: number;
    yieldBonus: number;
    cost: number;
    col: string;
    border: string;
}

export interface WeatherDef {
    id: string;
    n: string;
    icon: string;
    short: string;
    weight: number;
    col: string;
    desc: string;
    growDryMul: number;
    growPaddyMul: number;
    pestMul: number;
    autoWater: boolean;
    lines: string[];
}

export interface PestDef {
    id: string;
    n: string;
    potion: string;
    potionN: string;
    potionCost: number;
    col: string;
    desc: string;
    potionDesc: string;
    warn: string;
    cured: string;
}

export interface CropDef {
    id: string;
    n: string;
    terrain: 'dryland' | 'water';
    element: string;
    unlock: number;
    seed: number;
    grow: number;
    sell: number;
    xp: number;
    col: string;
    lore: string;
}

export interface FacDef {
    id: string;
    n: string;
    unlock: number;
    cost: number;
    up: number[];
    time: number;
    inp: Record<string, number>;
    out: string;
    xp: number;
    desc: string;
}

export interface BeastDef {
    id: string;
    n: string;
    element: string;
    habitat: 'dryland' | 'paddy';
    unlock: number;
    cost: number;
    period: number;
    product: string;
    gold: number;
    passive: string;
    tag: string;
    pdesc: string;
    lore: string;
    lines: string[];
}

export interface TownNpcDef {
    id: string;
    n: string;
    shop: string;
    role: string;
    likes: string[];
    lines: string[];
}

export interface TownShopDef {
    id: string;
    n: string;
    npc: string;
    hidden: boolean;
    reqLv?: number;
    reqKind?: string;
    reqNeed?: number;
    lockTip?: string;
    openTip?: string;
    unlockCrop?: string;
    unlockNeed?: number;
    acceptKinds: string[];
    acceptItems: string[];
    priceMul: number;
    desc: string;
}

export interface QuestDef {
    t: string;
    d: string;
    need: number;
    key: string;
    g: number;
    x: number;
    final: boolean;
}

export interface ItemMeta {
    n: string;
    base: number;
    kind: 'crop' | 'good' | 'beast';
    element: string;
    terrain?: string;
}

export class GameData {
    static readonly DAY_LEN = 150.0;
    static readonly SAVE_KEY = 'shanhai_meow_cocos_v1';
    static readonly SAVE_VERSION = 4;
    static readonly MAX_LEVEL = 12;

    static readonly TOWN_UNLOCK_LEVEL = 6;
    static readonly CHENGNAN_UNLOCK_LEVEL = 7;
    static readonly BLOCK_COUNT = 6;
    static readonly PLOTS_PER_BLOCK = 12;
    static readonly DRYLAND_PLOT_COUNT = 12;
    static readonly PADDY_PLOT_COUNT = 36;
    static readonly PADDY_INITIAL_UNLOCKED = 6;
    static readonly FERTILIZER_UNLOCK_LEVEL = 3;

    static readonly BLOCK_COSTS: number[] = [0, 800, 1800, 3600, 6800, 12000];

    static readonly SOIL_TIERS: SoilTierDef[] = [
        { tier: 0, n: '普通黄土', short: '黄土', speedMul: 1.0, yieldBonus: 0, cost: 0, col: '#C9A472', border: '#8C5A2B' },
        { tier: 1, n: '肥沃黑土', short: '黑土', speedMul: 1.25, yieldBonus: 1, cost: 1500, col: '#4A403A', border: '#2D241E' },
        { tier: 2, n: '灵蕴红土', short: '红土', speedMul: 1.55, yieldBonus: 2, cost: 4800, col: '#B85842', border: '#7A2E1E' },
    ];

    static readonly WEATHER_DEFS: Record<string, WeatherDef> = {
        sunny: {
            id: 'sunny', n: '晴天', icon: '晴', short: '旱地+10%', weight: 3, col: '#E89B2D',
            desc: '晴天：山海灵田旱地作物生长 +10%，虫害出现概率略升（×1.2）。',
            growDryMul: 1.10, growPaddyMul: 1.0, pestMul: 1.20, autoWater: false,
            lines: [
                '今日晴空万里，暖阳催草木生长，记得常给灵田添水哦。',
                '晨光和煦，灵草舒展长势旺，留心叶面有没有翠叶蚜。',
                '风清日暖好收成，晒药开炉皆相宜，莫让旱地渴了水。',
            ],
        },
        cloudy: {
            id: 'cloudy', n: '阴天', icon: '阴', short: '生长平稳', weight: 1, col: '#7A8B99',
            desc: '阴天：微风凉爽，各类灵田生长平稳（×1.0），虫害概率正常。',
            growDryMul: 1.0, growPaddyMul: 1.0, pestMul: 1.0, autoWater: false,
            lines: [
                '今日薄云轻笼，微风凉爽不燥热，灵田水土正温润。',
                '云淡风轻好惬意，草木安稳抽芽，偶需留心潜土蠹。',
                '天色柔和宜静养，不必频繁浇水，慢悠悠打理灵田吧。',
            ],
        },
        rainy: {
            id: 'rainy', n: '雨天', icon: '雨', short: '免浇水 · 水田+15%', weight: 1, col: '#4A90B8',
            desc: '雨天：旱地自动保持湿润免浇水，城南水田生长 +15%，虫害概率减半（×0.5）。',
            growDryMul: 1.0, growPaddyMul: 1.15, pestMul: 0.50, autoWater: true,
            lines: [
                '细雨绵绵润灵田，今日省下浇水活，顺便防一防湿雾蛾。',
                '雨落暖木檐，灵草喝足清露水，听着雨声炼丹最惬意。',
                '山谷薄雾伴微雨，水土丰沛不用愁，留意叶间小飞蛾。',
            ],
        },
    };

    static readonly FERTILIZER_DEF = {
        id: 'fertilizer',
        n: '草木滋养灵肥',
        short: '灵肥',
        cost: 25,
        yieldBonus: 1,
        unlock: 3,
        desc: '以山谷落叶与草木灰古法沤制，轻撒即可温润促生（收获产量 +1）。',
        unlockTip: '谷主照料愈发娴熟，现已解锁「灵肥」配方，轻撒田间即可温柔催生灵草。',
    };

    static readonly PEST_GROW_FACTOR = 0.40;
    static readonly PEST_DEFS: Record<string, PestDef> = {
        aphid: {
            id: 'aphid', n: '翠叶蚜', potion: 'potion_aphid', potionN: '苦楝驱蚜水',
            potionCost: 30, col: '#4CAF50',
            desc: '偏好晴日嫩叶的碧绿小虫，爱偷吮叶片灵露，会让灵草生长慢半拍。',
            potionDesc: '采苦楝嫩叶煎煮的草本清液，气味微苦却极温和，专请翠叶蚜搬家。',
            warn: '哎呀，几只翠叶蚜爬上了嫩叶，灵草生长变慢啦，快用苦楝驱蚜水清一清。',
            cured: '苦楝清香散开，翠叶蚜乖乖离开，灵草重又舒展身姿加速长大咯。',
        },
        borer: {
            id: 'borer', n: '潜土蠹', potion: 'potion_borer', potionN: '艾草净土液',
            potionCost: 35, col: '#9C6644',
            desc: '躲在阴凉松土里打盹的小甲虫，爱轻啃泥间灵气，使草木抽芽变缓。',
            potionDesc: '以陈年干艾草浸润而成的暖香药液，入土柔和，能安稳劝退潜土蠹。',
            warn: '松土里钻进了贪睡的潜土蠹，灵草长得慢了些，洒些艾草净土液就能解围。',
            cured: '温润艾香渗入泥土，潜土蠹悄悄溜走，灵草根系又恢复饱满活力啦。',
        },
        moth: {
            id: 'moth', n: '湿雾蛾', potion: 'potion_moth', potionN: '薄荷清雾露',
            potionCost: 35, col: '#3A8FB7',
            desc: '雨雾天爱在花叶间流连的白绒小蛾，翅粉微沉，会让灵草暂时放缓成长。',
            potionDesc: '取鲜摘薄荷与山泉蒸馏的清凉露水，一喷即散湿浊，轻松拂去湿雾蛾。',
            warn: '雨雾招来了几只湿雾蛾，灵草有点打蔫慢长了，喷点薄荷清雾露醒醒神吧。',
            cured: '清凉薄荷雾拂过叶面，湿雾蛾翩然飞远，灵草重新精神抖擞地生长啦。',
        },
    };
    static readonly PEST_ORDER: string[] = ['aphid', 'borer', 'moth'];

    static readonly MAPS = [
        { id: 'dryland', n: '山海灵田', sub: '6×12 可收缩灵田', unlock: 1 },
        { id: 'town', n: '灵谷镇', sub: '商贸/升级/奇遇', unlock: 6 },
        { id: 'chengnan', n: '城南荒田', sub: '36块水田生态', unlock: 7 },
    ];

    static readonly REDEEM_CODES: Record<string, { gold: number; repeatable: boolean; label: string }> = {
        SHLT888: { gold: 10000, repeatable: false, label: '山海灵田专属礼' },
    };

    static readonly CROPS: CropDef[] = [
        { id: 'zhuyu', n: '祝余草', terrain: 'dryland', element: 'wood', unlock: 1, seed: 8, grow: 25.0, sell: 14, xp: 4, col: '#57B7E8', lore: '《南山经·招摇之山》状如韭而青华，食之不饥。' },
        { id: 'xuncao', n: '薰草', terrain: 'dryland', element: 'wood', unlock: 2, seed: 18, grow: 45.0, sell: 32, xp: 7, col: '#9B6DD6', lore: '《西山经·浮山》臭如蘼芜，佩之可以已疠。' },
        { id: 'shatang', n: '沙棠果', terrain: 'dryland', element: 'wood', unlock: 4, seed: 40, grow: 80.0, sell: 72, xp: 12, col: '#F2B23C', lore: '《西山经·昆仑之丘》其实如李，食之使人不溺。' },
        { id: 'xuncao2', n: '荀草', terrain: 'dryland', element: 'wood', unlock: 6, seed: 85, grow: 130.0, sell: 155, xp: 20, col: '#E85D8A', lore: '《中山经·青要之山》方茎黄华赤实，服之美人色。' },
        { id: 'migu', n: '迷谷花', terrain: 'dryland', element: 'wood', unlock: 8, seed: 160, grow: 200.0, sell: 300, xp: 32, col: '#FFD968', lore: '《南山经》其状如榖而黑理，其华四照，佩之不迷。' },
        { id: 'danmu', n: '丹木果', terrain: 'dryland', element: 'fire', unlock: 10, seed: 320, grow: 300.0, sell: 620, xp: 55, col: '#E23D3D', lore: '《西山经·峚山》黄华赤实，其味如饴，食之不饥。' },
        { id: 'qingping', n: '青萍露', terrain: 'water', element: 'water', unlock: 7, seed: 70, grow: 95.0, sell: 135, xp: 18, col: '#3FD1B0', lore: '生于城南清溪浅泽，晨露凝叶，泡茶清心醒神。' },
        { id: 'hanling', n: '寒潭灵菱', terrain: 'water', element: 'water', unlock: 7, seed: 115, grow: 140.0, sell: 225, xp: 26, col: '#4AA3E8', lore: '《山海》泽国水实，清甜脆嫩，是南溟鲛人最爱之物。' },
        { id: 'cangminglian', n: '沧溟水莲', terrain: 'water', element: 'water', unlock: 8, seed: 210, grow: 210.0, sell: 420, xp: 40, col: '#67C8FF', lore: '浮于深水灵田的幽蓝仙莲，夜放清辉，可引龙宫商客。' },
        { id: 'yaochilian', n: '瑶池霜莲', terrain: 'water', element: 'water', unlock: 9, seed: 360, grow: 290.0, sell: 740, xp: 64, col: '#B5E8FF', lore: '凝霜结玉的水系至宝，唯高阶水田可育，价值连城。' },
    ];

    static readonly INV_ORDER: string[] = [
        'zhuyu', 'xuncao', 'shatang', 'xuncao2', 'migu', 'danmu',
        'qingping', 'hanling', 'cangminglian', 'yaochilian',
        'wangyourong', 'lingerrong', 'huozhong', 'huhuojing',
        'qingquanlu', 'feiyulin', 'jiaozhu',
        'ganliang', 'xiangnang', 'xianniang', 'yuronggao', 'jindan',
    ];

    static readonly FACS: FacDef[] = [
        { id: 'shijiu', n: '石臼坊', unlock: 2, cost: 200, up: [260, 520], time: 20.0, inp: { zhuyu: 3 }, out: 'ganliang', xp: 15, desc: '把祝余草舂成便携干粮，登山商队最爱。' },
        { id: 'zhizao', n: '织造坊', unlock: 3, cost: 450, up: [500, 950], time: 45.0, inp: { wangyourong: 2, xuncao: 2 }, out: 'xiangnang', xp: 25, desc: '腓腓的忘忧绒配薰草，缝一枚解忧香囊。' },
        { id: 'niangzao', n: '酿造坊', unlock: 5, cost: 900, up: [950, 1700], time: 70.0, inp: { shatang: 3 }, out: 'xianniang', xp: 40, desc: '沙棠果入坛，酿一壶不溺之愁的仙酿。' },
        { id: 'xianggao', n: '香膏坊', unlock: 7, cost: 1600, up: [1500, 2700], time: 90.0, inp: { xuncao2: 3 }, out: 'yuronggao', xp: 60, desc: '荀草熬膏，服之美人色，一盒难求。' },
        { id: 'danlu', n: '毕方丹炉', unlock: 9, cost: 3000, up: [2600, 4600], time: 120.0, inp: { danmu: 2, huozhong: 1 }, out: 'jindan', xp: 120, desc: '借毕方火种炼丹木，九转金丹价值连城。' },
    ];

    static readonly BEASTS: BeastDef[] = [
        { id: 'feifei', n: '腓腓', element: 'wood', habitat: 'dryland', unlock: 2, cost: 300, period: 40.0, product: 'wangyourong', gold: 0, passive: '', tag: '解忧 · 治愈系', pdesc: '解忧陪伴，山谷气氛担当', lore: '《中山经·霍山》其状如狸而白尾，有鬣，养之可以已忧。', lines: ['别皱眉啦，忧忧都被我吃掉咯～', '今天的阳光，是蜂蜜味的。', '摸摸头，烦恼清零！', '有我在，天天都是好日子～'] },
        { id: 'dangkang', n: '当康', element: 'earth', habitat: 'dryland', unlock: 4, cost: 700, period: 90.0, product: '', gold: 20, passive: 'double', tag: '丰穰 · 元气派', pdesc: '收获时 20% 几率双倍', lore: '《东山经·钦山》其状如豚而有牙，见则天下大穰。', lines: ['哼哼！大穰之兆！', '我闻到了金币的味道！', '丰收丰收，当当康康！', '拱一拱，土里全是宝贝！'] },
        { id: 'ershu', n: '耳鼠', element: 'wind', habitat: 'dryland', unlock: 5, cost: 1200, period: 55.0, product: 'lingerrong', gold: 0, passive: 'grow', tag: '元气 · 飞行系', pdesc: '全部作物生长速度 +10%', lore: '《北山经·丹熏之山》其状如鼠，菟首麋身，以其尾飞。', lines: ['听得到吗？种子在唱歌！', '我用尾巴飞一圈就回来～', '元气满满，冲冲冲！'] },
        { id: 'bifang', n: '毕方', element: 'fire', habitat: 'dryland', unlock: 7, cost: 2200, period: 70.0, product: 'huozhong', gold: 0, passive: 'proc', tag: '傲娇 · 火系', pdesc: '工坊加工速度 +30%', lore: '《西山经·章莪之山》状如鹤，一足，见则其邑有讹火。', lines: ['火候？本座从不失手。', '哼，才不是特意帮你的。', '丹炉的火，包在我身上！'] },
        { id: 'jiuwei', n: '九尾狐', element: 'spirit', habitat: 'dryland', unlock: 9, cost: 4000, period: 85.0, product: 'huhuojing', gold: 0, passive: 'price', tag: '腹黑 · 灵魅系', pdesc: '全部货物售价 +10%', lore: '《南山经·青丘之山》有兽焉，其状如狐而九尾。', lines: ['价格嘛……我说了算～', '九条尾巴，九种可爱。', '想暴富吗？先夸夸我。'] },
        { id: 'fuzhu', n: '夫诸', element: 'water', habitat: 'paddy', unlock: 7, cost: 1800, period: 60.0, product: 'qingquanlu', gold: 0, passive: 'water_grow', tag: '清润 · 水系', pdesc: '城南水田作物生长速度 +15%', lore: '《中山经·敖岸之山》其状如白鹿而四角，名曰夫诸，见则其邑大水。', lines: ['水田润泽，青萍长得可欢啦～', '四只角沾满露水，亮晶晶的！', '城南的水汽最舒服了。'] },
        { id: 'wenyao', n: '文鳐鱼', element: 'water', habitat: 'paddy', unlock: 8, cost: 2800, period: 75.0, product: 'feiyulin', gold: 0, passive: 'water_double', tag: '灵跃 · 水系', pdesc: '城南水田收获 25% 几率双倍', lore: '《西山经·泰器之山》状如鲤鱼，鱼身而鸟翼，常行西海，游于东海，以夜飞。', lines: ['扑通！贴着水面滑翔一圈～', '水田丰收的兆头来咯！', '今晚月光真好，适合飞鱼！'] },
        { id: 'yingyu', n: '赢鱼', element: 'water', habitat: 'paddy', unlock: 9, cost: 4600, period: 90.0, product: 'jiaozhu', gold: 0, passive: 'town_water_price', tag: '聚珍 · 水系', pdesc: '灵谷镇水系作物与隐藏店铺售价 +15%', lore: '《西山经·邽山》鱼身而鸟翼，音如鸳鸯，见则天下大水。', lines: ['灵谷镇暗阁里的掌柜都认得我～', '水莲开了，快去镇上卖个好价钱！', '啾啾，鲛珠又凝出一颗啦。'] },
    ];

    static readonly TOWN_NPCS: TownNpcDef[] = [
        { id: 'su_yaotong', n: '苏药童', shop: 'baicaotang', role: '百草堂掌柜', likes: ['zhuyu', 'xuncao', 'qingping'], lines: ['谷主来啦！新鲜采的灵草我这儿现结现收～', '祝余草配青萍露，镇上旅人抢着买！'] },
        { id: 'qingqiu_ajiu', n: '青丘阿九', shop: 'qiongjiangfang', role: '琼浆坊坊主', likes: ['xianniang', 'yuronggao', 'xiangnang'], lines: ['工坊出的精品只管送来，我给的价钱绝不亏待。', '香囊和仙酿，可是灵谷镇最俏的手信。'] },
        { id: 'dangkang_laodie', n: '当康老爹', shop: 'qizhenpu', role: '奇珍杂货铺东家', likes: ['shatang', 'migu', 'danmu'], lines: ['种田要舍得买好种子，城南水田开了更要常来逛！', '听说镇子深巷里藏着几家只认水系珍品的怪铺子……'] },
        { id: 'ali_popo', n: '阿狸婆婆', shop: 'lingshouchaliao', role: '灵兽茶寮老板娘', likes: ['wangyourong', 'lingerrong', 'qingquanlu'], lines: ['小腓腓今天乖不乖呀？带点灵兽绒来换茶钱吧。', '城南的水系灵兽可娇贵了，得好好养。'] },
        { id: 'g_tujiang', n: 'G土匠', shop: 'soil_workshop', role: '灵土师（地皮升级）', likes: ['zhuyu', 'shatang'], lines: ['好草靠好土养，把地脉理顺了，灵草自然长得叶厚根壮、药香扑鼻。', '寻常旱地虽能种草，若肯花心思培肥换土，收成可要丰润上许多。'] },
        { id: 'jiaoniang', n: '南溟鲛娘', shop: 'jiaoren_ge', role: '鲛人织月阁阁主（隐藏）', likes: ['hanling', 'jiaozhu'], lines: ['竟能种出城南寒潭灵菱……谷主是有缘人，请入内阁。', '凡人集市不懂这水灵气，我这儿出价高六成半。'] },
        { id: 'gui_chengxiang', n: '醉翁龟丞相', shop: 'bibo_niang', role: '碧波仙酿馆馆主（隐藏）', likes: ['qingping', 'xianniang'], lines: ['好一股清冽青萍香！老夫的私藏酒馆为你敞开。', '拿青萍露和仙酿来，老夫照单高价全收！'] },
        { id: 'cangming_longnv', n: '沧溟龙女', shop: 'longgong_hang', role: '龙宫秘宝行行主（隐藏）', likes: ['cangminglian', 'yaochilian', 'jindan'], lines: ['沧溟水莲与瑶池霜莲齐绽，龙宫商路正式向山海灵田开放。', '世间极品水葩与九转金丹，唯有本行出得起双倍灵金。'] },
    ];

    static readonly TOWN_VISIT_EVENTS = [
        { id: 'evt_chen_qianqian', visitTrigger: 7, npcId: 'chen_qianqian', n: '陈芊芊', tag: '母亲病重', storyPending: false, teaser: '一位神色焦急的少女在百草堂门前徘徊，似乎正为病重的母亲寻药……' },
        { id: 'evt_qinghe', visitTrigger: 11, npcId: 'qinghe', n: '青禾', tag: '迷路的少女', storyPending: false, teaser: '镇口石灯下站着一位四处张望的迷路少女青禾，衣袖沾着水田露气……' },
    ];

    static readonly TOWN_SHOPS: TownShopDef[] = [
        {
            id: 'baicaotang', n: '百草堂', npc: 'su_yaotong', hidden: false,
            reqLv: 6, reqKind: 'harvests', reqNeed: 15,
            lockTip: 'A大夫正在整理药柜与晒草竹匾，待谷主积累些许灵草收获（15次），百草堂便能迎客。',
            openTip: '百草堂正式挂牌迎客！A大夫备好满柜灵草与药方，随时静候谷主前来采买交流。',
            acceptKinds: ['crop'], acceptItems: [], priceMul: 1.08,
            desc: '直接收购山谷与水田产出的各类新鲜灵草，售价小幅高于基础集市。',
        },
        {
            id: 'qiongjiangfang', n: '琼浆坊', npc: 'qingqiu_ajiu', hidden: false,
            reqLv: 7, reqKind: 'sale_crop', reqNeed: 12,
            lockTip: '琼浆坊尚在试火调酿，待谷主先做熟草药销售（鲜草累计售出12件），便能迎来佳酿飘香。',
            openTip: '琼浆坊清香开张！百草成露、灵果入坛，谷主积累的草木底蕴总算酿出了好滋味。',
            acceptKinds: ['good'], acceptItems: [], priceMul: 1.15,
            desc: '专收石臼坊、织造坊、酿造坊、香膏坊与丹炉出品的精加工灵品。',
        },
        {
            id: 'lingshouchaliao', n: '灵兽茶寮', npc: 'ali_popo', hidden: false,
            reqLv: 8, reqKind: 'sale_good', reqNeed: 8,
            lockTip: '灵兽茶寮还在布置软垫与茶席，待工坊成品生意渐起（累计售出8件），便择日迎客。',
            openTip: '灵兽茶寮暖心开张！茶香袅袅伴毛绒相依，快带小灵兽来歇脚听风、结交新友吧。',
            acceptKinds: ['beast'], acceptItems: [], priceMul: 1.18,
            desc: '专收山海异兽产出的忘忧绒、清泉露、飞鱼鳞、鲛珠等珍材。',
        },
        {
            id: 'qizhenpu', n: '奇珍杂货铺', npc: 'dangkang_laodie', hidden: false,
            reqLv: 8, reqKind: 'sale_beast', reqNeed: 5,
            lockTip: '奇珍杂货铺正四处搜罗山海好物，待灵兽产物累计售出5件、镇上兴旺后便会揭幕。',
            openTip: '奇珍杂货铺隆重开张！四海灵物与巧思小件齐聚一堂，灵谷镇越发热闹红火啦！',
            acceptKinds: ['crop', 'good', 'beast'], acceptItems: [], priceMul: 1.05,
            desc: '灵谷镇百货总汇，百无禁忌统收，并暗藏隐藏店铺线索。',
        },
        {
            id: 'bibo_niang', n: '碧波仙酿馆', npc: 'gui_chengxiang', hidden: true,
            unlockCrop: 'qingping', unlockNeed: 10,
            acceptKinds: [], acceptItems: ['qingping', 'xianniang', 'qingquanlu'], priceMul: 1.55,
            desc: '【隐藏店铺】累计收获 10 株城南「青萍露」解锁；高价 1.55x 收购青萍露、沙棠仙酿与清泉露。',
        },
        {
            id: 'jiaoren_ge', n: '鲛人织月阁', npc: 'jiaoniang', hidden: true,
            unlockCrop: 'hanling', unlockNeed: 8,
            acceptKinds: [], acceptItems: ['hanling', 'feiyulin', 'jiaozhu', 'xiangnang'], priceMul: 1.65,
            desc: '【隐藏店铺】累计收获 8 株城南「寒潭灵菱」解锁；高价 1.65x 收购寒潭灵菱与水系珍材。',
        },
        {
            id: 'longgong_hang', n: '龙宫秘宝行', npc: 'cangming_longnv', hidden: true,
            unlockCrop: 'cangminglian', unlockNeed: 6,
            acceptKinds: [], acceptItems: ['cangminglian', 'yaochilian', 'jindan', 'jiaozhu'], priceMul: 2.00,
            desc: '【隐藏店铺】累计收获 6 株城南「沧溟水莲」解锁；双倍 2.0x 收购沧溟水莲、瑶池霜莲与九转金丹。',
        },
    ];

    static readonly LAND_COSTS: number[] = [100, 160, 240, 350, 480, 650, 880, 1200];
    static readonly PEN_COSTS: number[] = [500, 1400, 3000, 5200, 8000];

    static readonly TOOLS: Record<string, { n: string; eff: number[]; cost: number[]; gate: number[] }> = {
        shui: { n: '灵雨壶', eff: [25, 35, 50], cost: [220, 750], gate: [2, 5] },
        lian: { n: '玉镰', eff: [2, 3, 4], cost: [320, 1100], gate: [3, 6] },
    };

    static readonly PATHS = [
        { id: 'raw', n: '鲜货直售', col: '#6DBE45' },
        { id: 'good', n: '工坊深加工', col: '#E85D8A' },
        { id: 'beast', n: '灵兽产物', col: '#2E9E8F' },
        { id: 'town', n: '灵谷镇商贸', col: '#3B82F6' },
        { id: 'dig', n: '当康寻宝', col: '#FFB020' },
        { id: 'quest', n: '目标奖励', col: '#8B5CF6' },
    ];

    static readonly QUESTS: QuestDef[] = [
        { t: '开门红', d: '收获 3 次作物', need: 3, key: 'harvests', g: 60, x: 30, final: false },
        { t: '第一桶金', d: '累计经营收入达 200 金币', need: 200, key: 'earned', g: 80, x: 40, final: false },
        { t: '拓土开疆', d: '开垦至 6 块灵田', need: 6, key: 'plots', g: 100, x: 50, final: false },
        { t: '灵兽伙伴', d: '领养 1 只山海异兽', need: 1, key: 'beasts', g: 150, x: 80, final: false },
        { t: '工坊开张', d: '完成 1 次工坊加工', need: 1, key: 'processed', g: 200, x: 100, final: false },
        { t: '小富即安', d: '累计经营收入达 2,000 金币', need: 2000, key: 'earned', g: 300, x: 150, final: false },
        { t: '谷满仓', d: '开垦至 9 块灵田', need: 9, key: 'plots', g: 400, x: 200, final: false },
        { t: '灵兽成群', d: '同时拥有 3 只异兽', need: 3, key: 'beasts', g: 500, x: 250, final: false },
        { t: '商路通达', d: '累计售出 50 件货物', need: 50, key: 'sold', g: 600, x: 300, final: false },
        { t: '丹道初成', d: '炼出 1 枚九转金丹', need: 1, key: 'jindan', g: 1000, x: 500, final: false },
        { t: '山海谷主', d: '达到 Lv.10 且累计经营收入 20,000 金币', need: 1, key: 'final', g: 2000, x: 0, final: true },
    ];

    static readonly TABS = [
        { id: 'market', n: '集市' },
        { id: 'work', n: '工坊' },
        { id: 'beast', n: '灵兽' },
        { id: 'build', n: '建设' },
        { id: 'quest', n: '目标' },
    ];

    static readonly FLAVORS: string[] = [
        '软乎乎的异兽们，正在替你打理山谷～',
        '行情每天刷新，热销作物更值钱',
        '把收益投回土地，山谷就会一直长大',
        '灵兽们偶尔会冒气泡吐槽，戳戳它们',
        '听说 Lv.6 会解锁灵谷镇，Lv.7 还有城南 36 块水田！',
    ];

    private static readonly EXISTING_SVG_KEYS = new Set<string>([
        'beast_bifang', 'beast_dangkang', 'beast_ershu', 'beast_feifei', 'beast_jiuwei',
        'crop_danmu_1', 'crop_danmu_2', 'crop_migu_1', 'crop_migu_2', 'crop_shatang_1', 'crop_shatang_2',
        'crop_sprout', 'crop_xuncao2_1', 'crop_xuncao2_2', 'crop_xuncao_1', 'crop_xuncao_2', 'crop_zhuyu_1', 'crop_zhuyu_2',
        'item_ganliang', 'item_huhuojing', 'item_huozhong', 'item_jindan', 'item_lingerrong',
        'item_wangyourong', 'item_xiangnang', 'item_xianniang', 'item_yuronggao',
        'ui_coin', 'ui_drop', 'ui_lock', 'ui_paw',
    ]);

    static xpNeed(lv: number): number {
        return Math.round(40.0 * Math.pow(lv, 1.35));
    }

    static paddyPlotCost(unlockedCount: number): number {
        const step = Math.max(0, unlockedCount - GameData.PADDY_INITIAL_UNLOCKED);
        return Math.round(260.0 + step * 85.0 + step * step * 4.5);
    }

    static getCrop(id: string): CropDef | null {
        return GameData.CROPS.find((c) => c.id === id) || null;
    }

    static getCropsByTerrain(terrain: 'dryland' | 'water'): CropDef[] {
        return GameData.CROPS.filter((c) => c.terrain === terrain);
    }

    static getFac(id: string): FacDef | null {
        return GameData.FACS.find((f) => f.id === id) || null;
    }

    static getBeast(id: string): BeastDef | null {
        return GameData.BEASTS.find((b) => b.id === id) || null;
    }

    static getBeastsByHabitat(habitat: 'dryland' | 'paddy'): BeastDef[] {
        return GameData.BEASTS.filter((b) => b.habitat === habitat);
    }

    static getTownShop(id: string): TownShopDef | null {
        return GameData.TOWN_SHOPS.find((s) => s.id === id) || null;
    }

    static getTownNpc(id: string): TownNpcDef | null {
        return GameData.TOWN_NPCS.find((n) => n.id === id) || null;
    }

    static getMap(id: string) {
        return GameData.MAPS.find((m) => m.id === id) || null;
    }

    static getTownVisitEvent(visitCount: number) {
        return GameData.TOWN_VISIT_EVENTS.find((e) => e.visitTrigger === visitCount) || null;
    }

    static getItemsMap(): Record<string, ItemMeta> {
        const items: Record<string, ItemMeta> = {};
        for (const c of GameData.CROPS) {
            items[c.id] = {
                n: c.n,
                base: c.sell,
                kind: 'crop',
                element: c.element,
                terrain: c.terrain,
            };
        }
        const goods: Array<[string, string, number, string]> = [
            ['ganliang', '祝余干粮', 75, 'wood'],
            ['xiangnang', '解忧香囊', 230, 'wood'],
            ['xianniang', '沙棠仙酿', 400, 'water'],
            ['yuronggao', '玉容香膏', 850, 'wood'],
            ['jindan', '九转金丹', 2600, 'fire'],
        ];
        for (const [id, n, base, element] of goods) {
            items[id] = { n, base, kind: 'good', element };
        }
        const beastItems: Array<[string, string, number, string]> = [
            ['wangyourong', '忘忧绒', 30, 'wood'],
            ['lingerrong', '灵耳绒', 45, 'wind'],
            ['huozhong', '毕方火种', 90, 'fire'],
            ['huhuojing', '狐火晶', 150, 'spirit'],
            ['qingquanlu', '清泉露', 110, 'water'],
            ['feiyulin', '飞鱼鳞', 175, 'water'],
            ['jiaozhu', '鲛珠', 280, 'water'],
        ];
        for (const [id, n, base, element] of beastItems) {
            items[id] = { n, base, kind: 'beast', element };
        }
        return items;
    }

    static toolDesc(key: string, lv: number): string {
        const idx = Math.max(0, Math.min(2, lv - 1));
        if (key === 'shui') {
            const effs = [25, 35, 50];
            return `浇水缩短剩余时间 ${effs[idx]}%`;
        } else if (key === 'lian') {
            const effs = [2, 3, 4];
            let s = `每次收获 ${effs[idx]} 株作物`;
            if (lv >= 2) s += ' · 解锁一键收获';
            return s;
        }
        return '';
    }

    static fmtNum(n: number): string {
        const v = Math.round(n);
        const neg = v < 0;
        const s = String(Math.abs(v));
        let out = '';
        let cnt = 0;
        for (let i = s.length - 1; i >= 0; i--) {
            if (cnt > 0 && cnt % 3 === 0) out = ',' + out;
            out = s[i] + out;
            cnt++;
        }
        return neg ? '-' + out : out;
    }

    static fmtTime(sec: number): string {
        const s = Math.max(0, Math.ceil(sec));
        if (s < 60) return `${s}秒`;
        const m = Math.floor(s / 60);
        const r = s % 60;
        return `${m}:${r < 10 ? '0' + r : r}`;
    }

    static fmtDur(sec: number): string {
        const s = Math.max(0, Math.floor(sec));
        const h = Math.floor(s / 3600);
        const m = Math.floor((s % 3600) / 60);
        if (h > 0) return `${h}时${m}分`;
        return `${m}分${s % 60}秒`;
    }

    private static readonly GHIBLI_CROP_KEYS = new Set<string>([
        'zhuyu', 'xuncao', 'shatang', 'xuncao2', 'migu', 'danmu',
        'qingping', 'hanling', 'cangminglian', 'yaochilian',
    ]);
    private static readonly GHIBLI_BEAST_KEYS = new Set<string>([
        'feifei', 'dangkang', 'ershu', 'bifang', 'jiuwei',
        'fuzhu', 'wenyao', 'yingyu',
    ]);
    private static readonly GHIBLI_ITEM_KEYS = new Set<string>(['qingquanlu', 'feiyulin', 'jiaozhu']);

    static cropIconRes(cropId: string, stage: 0 | 1 | 2): string {
        if (stage === 0) return 'textures/ghibli/crop_sprout';
        if (GameData.GHIBLI_CROP_KEYS.has(cropId)) return `textures/ghibli/crop_${cropId}_2`;
        const key = `crop_${cropId}_${stage}`;
        if (GameData.EXISTING_SVG_KEYS.has(key)) return `textures/svg/${key}`;
        return stage === 1 ? 'textures/ghibli/crop_zhuyu_2' : 'textures/ghibli/crop_zhuyu_2';
    }

    static beastIconRes(beastId: string): string {
        if (GameData.GHIBLI_BEAST_KEYS.has(beastId)) return `textures/ghibli/beast_${beastId}`;
        const key = `beast_${beastId}`;
        if (GameData.EXISTING_SVG_KEYS.has(key)) return `textures/svg/${key}`;
        return 'textures/svg/beast_feifei';
    }

    static itemIconRes(id: string): string {
        if (GameData.getCrop(id)) {
            return GameData.cropIconRes(id, 2);
        }
        if (GameData.GHIBLI_ITEM_KEYS.has(id)) return `textures/ghibli/item_${id}`;
        const key = `item_${id}`;
        if (GameData.EXISTING_SVG_KEYS.has(key)) return `textures/svg/${key}`;
        return 'textures/svg/item_wangyourong';
    }
}
