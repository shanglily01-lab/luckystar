import type { ViewId } from '../types';

export type HallId =
  | 'gate'
  | 'office'
  | 'library'
  | 'maitreya'
  | 'mahavira'
  | 'guanyin'
  | 'wenshu'
  | 'wenchang'
  | 'yaoshi'
  | 'tower'
  | 'dizang'
  | 'wealth'
  | 'pool';

export function entryLabel(id: HallId) {
  switch (id) {
    case 'guanyin': case 'wenshu': case 'wenchang': case 'library': return '入阁';
    case 'wealth': return '入庙';
    case 'office': return '入客堂';
    case 'tower': return '入塔';
    case 'gate': return '入寺';
    default: return '入殿';
  }
}

export type Hall = {
  id: HallId;
  name: string;
  kicker: string;
  focus: string;
  statue: string;
  mantra: string;
  seek: string;
  prayer: string;
  note: string;
  imageMeaning: string;
  etiquette: string;
  incense: boolean;
  circle: string;
  back?: { id: 'weituo' | 'bigan'; name: string; mantra: string; seek: string };
  paper: boolean;
  asks: { label: string; view: ViewId }[];
};

export const HALLS: Hall[] = [
  {
    id: 'gate',
    name: '山門',
    kicker: '入寺',
    focus: '净手摄心',
    statue: 'gate',
    mantra: '',
    seek: '净手摄心，恭敬入寺。',
    prayer: '愿我入此山门，暂息纷扰，以清净心待人接物。',
    note: '山门为入寺之始。入门先敛身心，以清净意，随众参礼。',
    imageMeaning: '山门常见三门并列，借以表空、无相、无愿三解脱门。',
    etiquette: '轻触左侧净手钵，净手毕，由山门入寺。',
    incense: false,
    circle: '',
    paper: false,
    asks: [],
  },
  {
    id: 'office',
    name: '客堂',
    kicker: '兑换',
    focus: '请香供养',
    statue: 'office',
    mantra: '',
    seek: '随力供养，贵在发心。',
    prayer: '愿此供养，长养善念，广结善缘。',
    note: '客堂为寺院接待来访者、解答问询之所。此处兼设香品、供具目录。',
    imageMeaning: '香、花、灯、水、果皆可作为供物。香喻戒德，灯喻智慧，净水喻清净心。',
    etiquette: '入堂阅览价目，按需请取。所请供具收入背包，参访与阅览均免费。',
    incense: false,
    circle: '',
    paper: false,
    asks: [],
  },
  {
    id: 'library',
    name: '藏經閣',
    kicker: '阅读',
    focus: '闻法明理',
    statue: 'library',
    mantra: '',
    seek: '闻法思惟，依教奉行。',
    prayer: '愿我闻法生慧，所学皆能利益有情。',
    note: '藏经阁为典藏经籍之所。于此静心阅经，随文思惟。',
    imageMeaning: '「经、律、论」合称三藏。经载教法，律明行持，论阐义理。',
    etiquette: '入阁轻触书案，恭阅《心经》节选。诵读宜从容，读后可将善愿回向众生。',
    incense: false,
    circle: '',
    paper: false,
    asks: [],
  },
  {
    id: 'maitreya',
    name: '彌勒 · 天王殿',
    kicker: '中轴第一殿',
    focus: '宽心解忧 · 广结善缘',
    statue: 'maitreya',
    mantra: '南无当来下生弥勒尊佛',
    seek: '愿学宽容，常生欢喜，善待一切来者。',
    prayer: '愿我常怀慈心，宽以待人，所至之处皆结善缘。',
    note: '天王殿为入寺首殿。前礼弥勒，后瞻韦驮，两侧四大天王表护持正法。',
    imageMeaning: '汉地常借布袋和尚的笑颜、布袋与宽舒坐姿表现弥勒，寓欢喜与包容。殿后韦驮菩萨执杵，表护持僧众。',
    etiquette: '于弥勒像前合掌礼敬，至殿后向韦驮菩萨问讯。问讯即合掌躬身致敬。',
    incense: true,
    circle: '顺时针绕一圈，右肩朝着弥勒',
    back: { id: 'weituo', name: '韋馱', mantra: '南无韦驮菩萨', seek: '韦驮菩萨护持正法。于此合掌问讯，无须另行拈香。' },
    paper: true,
    asks: [],
  },
  {
    id: 'mahavira',
    name: '大雄寶殿',
    kicker: '主殿',
    focus: '阖家平安 · 福慧双修',
    statue: 'sakyamuni',
    mantra: '南无本师释迦牟尼佛',
    seek: '感念佛恩，愿家眷安和，身口意常行善法。',
    prayer: '愿我止恶修善，常护正念。愿家眷和合，一切有情离苦得乐。',
    note: '大雄宝殿为本寺主殿。「大雄」是对佛陀的尊称，赞叹其降伏烦恼的勇力。',
    imageMeaning: '本殿奉本师释迦牟尼佛。佛像端坐，右手举掌示无畏，意在令众生远离恐惧。身后背光寓智慧光明。',
    etiquette: '礼佛前先摄心，合掌称念佛号。礼毕，将所修善行回向亲眷及一切众生。',
    incense: true,
    circle: '顺时针绕一圈，右肩朝着佛',
    paper: true,
    asks: [],
  },
  {
    id: 'guanyin',
    name: '觀音閣',
    kicker: '配殿',
    focus: '亲眷安宁 · 家庭和合',
    statue: 'guanyin',
    mantra: '南无观世音菩萨',
    seek: '为亲眷安宁、家庭和合发愿，也愿自己能体恤他人。',
    prayer: '愿我常怀悲心，善听苦声。愿亲眷安宁，困厄之人皆得扶持。',
    note: '观音阁奉观世音菩萨。观音以大悲为本，闻声救苦，提醒参礼者也倾听身边人的苦恼。',
    imageMeaning: '白衣表清净，净瓶与杨柳常寓甘露洒净、慈心济苦。造像两侧为善财童子与龙女。',
    etiquette: '合掌称念观世音菩萨圣号，默念所牵挂之人，礼毕以一件善行践愿。',
    incense: true,
    circle: '顺时针绕一圈，右肩朝着观音',
    paper: false,
    asks: [],
  },
  {
    id: 'wenshu',
    name: '文殊閣',
    kicker: '配殿',
    focus: '开启智慧 · 明辨是非',
    statue: 'wenshu',
    mantra: '南无文殊师利菩萨',
    seek: '愿于学业、抉择与处世之际，明辨是非，远离偏执。',
    prayer: '愿我勤修闻思，明辨善恶，以智慧解疑，以慈心行事。',
    note: '文殊阁奉文殊师利菩萨，表般若智慧。「般若」指如实观照、明辨事理的智慧。',
    imageMeaning: '智剑象征断除无明，经卷表闻思佛法，青狮表说法无畏。',
    etiquette: '称念文殊菩萨圣号，静观所疑。礼毕择一善行，付诸实践。',
    incense: true,
    circle: '顺时针绕一圈，右肩朝着文殊',
    paper: false,
    asks: [],
  },
  {
    id: 'wenchang',
    name: '文昌閣',
    kicker: '民间',
    focus: '学业考试 · 求职立业',
    statue: 'wenchang',
    mantra: '文昌帝君',
    seek: '为求学、应试与立业陈愿，以笃学守信自勉。',
    prayer: '愿我笃志勤学，临考心定，所学有所用，所行不负人。',
    note: '文昌阁沿民间敬惜字纸、崇文重教之俗而设。文昌帝君与佛教的文殊菩萨各有渊源。',
    imageMeaning: '文昌帝君是民间信仰中与文运、科举相关的神祇。冠服与手中笏板取传统文官形象。',
    etiquette: '整衣肃立，躬身致敬，默陈所愿。此处为民俗礼敬，无须诵念佛号。',
    incense: true,
    circle: '绕一圈再离开',
    paper: false,
    asks: [],
  },
  {
    id: 'yaoshi',
    name: '藥師殿',
    kicker: '配殿',
    focus: '身心安康 · 消解病苦',
    statue: 'yaoshi',
    mantra: '南无消灾延寿药师佛',
    seek: '为病者及照护者祈愿身心安稳。祈愿可作精神慰藉，就医用药仍请遵医嘱。',
    prayer: '愿病苦者得善医护，身心安稳。愿照护之人亦得休养，长养慈心。',
    note: '药师殿奉药师琉璃光如来。《药师经》记载如来因地所发十二大愿，关怀病苦、饥乏等众生之苦。',
    imageMeaning: '琉璃色佛身寓清净光明，药钵与药草表救护病苦的悲愿。',
    etiquette: '称念药师佛圣号，可供净水或燃灯。礼毕以关怀、陪伴践行所愿。',
    incense: true,
    circle: '顺时针绕一圈，右肩朝着药师佛',
    paper: false,
    asks: [],
  },
  {
    id: 'tower',
    name: '延壽塔',
    kicker: '生祠',
    focus: '祈福延寿 · 亲眷康泰',
    statue: 'tower',
    mantra: '',
    seek: '祈愿亲眷身心康泰，福慧增长。',
    prayer: '愿亲眷身心安泰，善缘具足。愿我知恩报恩，常行孝养。',
    note: '延寿塔共七层，层层环列佛龛。入塔可瞻礼，塔外可为在世亲眷合掌祝愿。',
    imageMeaning: '每层内壁环列七重佛龛。观音表慈悲，弥勒表欢喜。明灯标示已供奉之龛位，选择空龛可奉请佛像。',
    etiquette: '塔外合掌发愿，无须持香。入塔可切换楼层、环视佛龛。登录后选择空龛，使用金币或生祠牌点灯供奉，亦可在「我的供奉」续供。',
    incense: false,
    circle: '',
    paper: false,
    asks: [],
  },
  {
    id: 'dizang',
    name: '地藏殿',
    kicker: '配殿',
    focus: '追思先人 · 回向亡亲',
    statue: 'dizang',
    mantra: '南无地藏王菩萨',
    seek: '追念故亲，以善行回向亡者，亦愿在世眷属平安。',
    prayer: '愿以此善念，回向历代先亡及一切有情，愿皆离苦，得安乐。',
    note: '地藏殿奉地藏王菩萨，以大愿与孝亲为旨。来此可追思先人，亦可为现世父母祈安。',
    imageMeaning: '锡杖与摩尼宝珠是地藏菩萨常见的持物，寓救拔苦难、以光明照破幽暗。',
    etiquette: '礼敬地藏菩萨后，可立往生牌、书写追思寄语。焚化纸钱属民间追思习俗，可随愿选择。',
    incense: true,
    circle: '顺时针绕一圈，右肩朝着地藏',
    paper: true,
    asks: [],
  },
  {
    id: 'wealth',
    name: '財神廟',
    kicker: '民间',
    focus: '正财丰足 · 事业顺遂',
    statue: 'zhaogongming',
    mantra: '财神',
    seek: '愿生计安稳，经营有道，取财有义，余力济人。',
    prayer: '愿我诚信立业，取予有度，家计安稳，常能周济有需之人。',
    note: '财神庙为民间信俗所设，寄托安业、丰足之愿。参礼时亦可反观取财与用财之道。',
    imageMeaning: '本庙主祀武财神赵公明，另祀文财神比干。民间常借比干之忠直，寄寓公平诚信。',
    etiquette: '肃立致敬，默陈所愿。参礼比干时躬身致意即可。此处依民俗设礼。',
    incense: true,
    circle: '绕一圈再离开',
    back: { id: 'bigan', name: '文財神比干', mantra: '文财神比干', seek: '敬仰比干忠直之德，于此躬身致敬。' },
    paper: true,
    asks: [],
  },
  {
    id: 'pool',
    name: '許願池',
    kicker: '庭中',
    focus: '寄愿祈福 · 践行所愿',
    statue: 'pool',
    mantra: '',
    seek: '发愿宜具体，践愿贵持久。',
    prayer: '愿我所发善愿，日日力行，亦愿他人同得安乐。',
    note: '许愿池为寄愿之所。以红绸记愿，以莲灯寄意。',
    imageMeaning: '莲花出淤泥而清净，常用以比喻身处尘世而不染著。红绸系愿则取自民间习俗。',
    etiquette: '可选红绸书愿，或点一盏莲灯。愿行圆满后，可回此处还愿。',
    incense: false,
    circle: '',
    paper: false,
    asks: [],
  },
];

export const PATH: HallId[] = ['gate', 'office', 'maitreya', 'mahavira', 'guanyin', 'wenshu', 'wenchang', 'yaoshi', 'tower', 'dizang', 'wealth', 'pool', 'library'];

export const TEMPLE_NAME = '栖云寺';

export function nextHall(id: HallId): HallId | null {
  const index = PATH.indexOf(id);
  if (index < 0 || index >= PATH.length - 1) return null;
  return PATH[index + 1];
}

export function prevHall(id: HallId): HallId | null {
  const index = PATH.indexOf(id);
  if (index <= 0) return null;
  return PATH[index - 1];
}

export function hallOf(id: HallId) {
  return HALLS.find((item) => item.id === id)!;
}


export const RELATIONS = ['父亲', '母亲', '本人', '配偶', '子女', '其他'] as const;
export const HOPES = ['平安', '病愈', '延寿'] as const;
export const DEAD_RELATIONS = ['祖父', '祖母', '外祖父', '外祖母', '父亲', '母亲', '其他'] as const;
export const WISH_KINDS = ['平安', '前程', '婚姻', '财运', '健康', '先人', '其他'] as const;
export const WEALTH_ASKS = ['稳定收入', '生意', '周转'] as const;

export const ARTICLES = [
  { title: '参礼次第', body: '本寺参礼自山门净手始。经客堂，礼天王殿、大雄宝殿，再随愿参访各殿。拈香随愿，亦可直接由左右侧门进入，礼敬时可选两侧拜垫。各寺仪轨有别，实地参访请依常住引导。' },
  { title: '合掌与问讯', body: '合掌时十指并拢，两掌相合，置于胸前，以示收摄身心。问讯时合掌躬身，徐徐直身。顶礼则屈膝俯身，额触拜垫，以表谦恭。行动不便者也可合掌致敬。' },
  { title: '拈香与供养', body: '香、花、灯、果、净水皆可表敬意。三支香可借喻戒、定、慧。本寺画面中三支同燃，持香三拜，每拜间隔三秒，礼毕一同入炉。此为场景交互节奏，香品多寡与价格不衡量发心深浅。' },
  { title: '发愿与回向', body: '发愿，是立下愿意践行的善念。回向，是将所修善行的功德，愿与他人共享。譬如为亲人祈安，也可发愿多加陪伴，并愿天下孤独者皆有依怙。' },
  { title: '民俗与追思', body: '焚化纸钱是民间寄托哀思、祈安纳福的习俗。本寺仅在部分殿院设虚拟化宝炉，随愿参与。礼佛、参访、追思均无须焚纸。也可默念、献花、行善回向。' },
  { title: '心经', body: '《般若波罗蜜多心经》节选 · 唐玄奘译\n\n观自在菩萨，行深般若波罗蜜多时，照见五蕴皆空，度一切苦厄。\n\n五蕴指色、受、想、行、识。观照身心因缘和合、时时迁变，是学习放下执著的起点。' },
];
