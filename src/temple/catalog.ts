import { Solar } from 'lunar-javascript';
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

export type Hall = {
  id: HallId;
  name: string;
  kicker: string;
  statue: string;
  mantra: string;
  seek: string;
  prayer: string;
  note: string;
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
    statue: 'gate',
    mantra: '',
    seek: '净手，再往里走。',
    prayer: '',
    note: '这是栖云寺的大门。灰瓦、朱柱，三座门都开着，进去是客堂。',
    incense: false,
    circle: '',
    paper: false,
    asks: [],
  },
  {
    id: 'office',
    name: '客堂',
    kicker: '兑换',
    statue: 'office',
    mantra: '',
    seek: '用金币换成供养。参观本身不收费。',
    prayer: '',
    note: '柜上陈列清香、檀香、香油、纸钱、红绸、牌位和小佛像，香客在堂里兑换。堂里有直通各殿的通道。',
    incense: false,
    circle: '',
    paper: false,
    asks: [],
  },
  {
    id: 'library',
    name: '藏經閣',
    kicker: '阅读',
    statue: 'library',
    mantra: '',
    seek: '游览走到这里，可以坐下读心经。不收费。',
    prayer: '',
    note: '楼阁重檐，取藏经楼的安静，不做成殿里的佛像。礼佛规矩和民间说法在寺门首页。',
    incense: false,
    circle: '',
    paper: false,
    asks: [],
  },
  {
    id: 'maitreya',
    name: '彌勒 · 天王殿',
    kicker: '中轴第一殿',
    statue: 'maitreya',
    mantra: '南无当来下生弥勒尊佛',
    seek: '进寺先礼弥勒，求欢喜、顺遂。四大天王只作陈设。',
    prayer: '愿出入平安，心里欢喜顺遂。',
    note: '天王殿正中用汉地常见的布袋弥勒：笑口、坦腹、倚布袋。这一路可见于灵隐寺等丛林的天王殿，这里是新绘，不是原像。',
    incense: true,
    circle: '顺时针绕一圈，右肩朝着弥勒',
    back: { id: 'weituo', name: '韋馱', mantra: '南无韦驮菩萨', seek: '背面问讯韦驮，求这一路护持。不再烧一炉香。' },
    paper: true,
    asks: [],
  },
  {
    id: 'mahavira',
    name: '大雄寶殿',
    kicker: '主殿',
    statue: 'sakyamuni',
    mantra: '南无本师释迦牟尼佛',
    seek: '主礼。为全家平安和今天的事发愿。所求要自己去做，这里只记下这一拜。',
    prayer: '愿保佑好运，全家平安。',
    note: '黄墙、朱柱、灰瓦、须弥座、舟形背光、贴金坐佛。右手施无畏，左手禅定。这是汉地大雄宝殿最常见的主尊做法，如白马寺、少林常住院一类，不临摹某一尊。',
    incense: true,
    circle: '顺时针绕一圈，右肩朝着佛',
    paper: true,
    asks: [],
  },
  {
    id: 'guanyin',
    name: '觀音閣',
    kicker: '配殿',
    statue: 'guanyin',
    mantra: '南无观世音菩萨',
    seek: '民众为婚姻、子嗣、寻人、病中求平安来这里。',
    prayer: '愿所求平安，家人安稳。',
    note: '白衣、宝冠、璎珞、净瓶、杨柳。善财、龙女立在座侧。香炉在殿外，殿内是跪拜的布垫。这里是新绘。',
    incense: true,
    circle: '顺时针绕一圈，右肩朝着观音',
    paper: false,
    asks: [],
  },
  {
    id: 'wenshu',
    name: '文殊閣',
    kicker: '配殿',
    statue: 'wenshu',
    mantra: '南无文殊师利菩萨',
    seek: '求心里明白、能做决断。文殊不是文昌。',
    prayer: '愿祈求仕途顺利。',
    note: '宝冠、璎珞、智剑、经卷。青狮在座侧，另一侧立着侍者。香炉在殿外，殿内是跪拜的布垫。这里是新绘。',
    incense: true,
    circle: '顺时针绕一圈，右肩朝着文殊',
    paper: false,
    asks: [],
  },
  {
    id: 'wenchang',
    name: '文昌閣',
    kicker: '民间',
    statue: 'wenchang',
    mantra: '文昌帝君',
    seek: '考试、升学、功名、工作前程来这里。',
    prayer: '愿学业进步，考试顺利。',
    note: '帝君冠服、抱笏，是民间文昌阁的装束，不做成菩萨相。',
    incense: true,
    circle: '绕一圈再离开',
    paper: false,
    asks: [],
  },
  {
    id: 'yaoshi',
    name: '藥師殿',
    kicker: '配殿',
    statue: 'yaoshi',
    mantra: '南无消灾延寿药师佛',
    seek: '在世人求平安，病人求病愈、延寿。',
    prayer: '愿身体平安，病苦减轻。',
    note: '药师为青色身，左手钵，右手持药。香炉在殿外，殿内是跪拜的布垫。这里是新绘。',
    incense: true,
    circle: '顺时针绕一圈，右肩朝着药师佛',
    paper: false,
    asks: [],
  },
  {
    id: 'tower',
    name: '延壽塔',
    kicker: '生祠',
    statue: 'tower',
    mantra: '',
    seek: '塔外双手合十祈福。点塔门立长生禄位。',
    prayer: '愿身心安稳，岁月绵长。',
    note: '七层石塔独立在药师殿后。正面一块匾，一座门。塔外只合十祈福，不持香。点门进去，沿圆环供牌，牌后一盏灯。',
    incense: false,
    circle: '',
    paper: false,
    asks: [],
  },
  {
    id: 'dizang',
    name: '地藏殿',
    kicker: '配殿',
    statue: 'dizang',
    mantra: '南无地藏王菩萨',
    seek: '为已故的人安魂，或把话托地藏转达。',
    prayer: '愿先人安稳，心里的话送到。',
    note: '宝冠、璎珞、锡杖、摩尼珠，座侧立着侍者。香炉在殿外，殿内是跪拜的布垫。这里是新绘。',
    incense: true,
    circle: '顺时针绕一圈，右肩朝着地藏',
    paper: true,
    asks: [],
  },
  {
    id: 'wealth',
    name: '財神廟',
    kicker: '民间',
    statue: 'zhaogongming',
    mantra: '财神',
    seek: '求收入、生意、周转。所求要自己去做，这里只记下这一拜。',
    prayer: '愿财路顺遂，收支安稳。',
    note: '侧庙。正中是坐着的财神，笑容喜气，红袍金冠，手捧元宝。文财神比干也坐在侧。',
    incense: true,
    circle: '绕一圈再离开',
    back: { id: 'bigan', name: '文財神比干', mantra: '文财神比干', seek: '比干前只问讯，不再烧一炉香。' },
    paper: true,
    asks: [],
  },
  {
    id: 'pool',
    name: '許願池',
    kicker: '庭中',
    statue: 'pool',
    mantra: '',
    seek: '愿若还没写完，系一条红绸留下。',
    prayer: '',
    note: '庭中水池与红绸，不上香。',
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

export function lunarMark(date = new Date()) {
  const day = Solar.fromYmd(date.getFullYear(), date.getMonth() + 1, date.getDate()).getLunar().getDay();
  if (day === 1) return '初一';
  if (day === 15) return '十五';
  return '';
}

export const RELATIONS = ['父亲', '母亲', '本人', '配偶', '子女', '其他'] as const;
export const HOPES = ['平安', '病愈', '延寿'] as const;
export const DEAD_RELATIONS = ['祖父', '祖母', '外祖父', '外祖母', '父亲', '母亲', '其他'] as const;
export const WISH_KINDS = ['平安', '前程', '婚姻', '财运', '健康', '先人', '其他'] as const;
export const WEALTH_ASKS = ['稳定收入', '生意', '周转'] as const;

export const ARTICLES: { title: string; body: string }[] = [
  {
    title: '这座寺怎么走',
    body: '栖云寺建在山上。从山门净手，经客堂，先礼天王殿弥勒，再进大雄宝殿。婚姻去观音阁，决断去文殊阁，前程去文昌阁，在世人和病人去药师殿，延寿去延寿塔，已故的人去地藏殿，求财去侧面财神庙，愿写在许愿池。最后到藏经阁。殿与殿之间要走一段山路，不能直接跨过去。首页点缩略图可看全景和路线。',
  },
  {
    title: '礼佛规矩',
    body: '先净手。殿外点香炉，进入上香仪式。以自己的眼睛看殿，只看见手里的香。跟着节奏点燃、静思、礼拜，一共三拜，再把香插入香炉。礼毕才能退出。静思时用这一殿的默认祈祷，也可以说出自己的祈祷。烧纸同样单独进入仪式。香在炉中燃烧，约五分钟焚净。殿门都开着，正中看得见佛身，看不见佛头，正门不能进，从左右侧门进殿，不踏门槛。选左右坐垫坐下，正中是住持的位子。双手合十，静思，磕头，抬起，一共三次。韦驮和比干只问讯。',
  },
  {
    title: '民间说法',
    body: '三支香表示戒定慧，也表示佛法僧，这座寺就按三支。香越大越灵、抢头香、男女左右手、初一十五不吃素不能拜、晚上拜不算、许愿不还就有报应，都是民间说法，不拦礼拜。佛殿不收纸钱，客堂不卖酒肉。',
  },
  {
    title: '心经',
    body: '般若波罗蜜多心经是每日诵经里听得到的短经。观自在菩萨行深般若波罗蜜多时，照见五蕴皆空，度一切苦厄。全文在诵经时听和尚唱，这里先记住：心无挂碍，无有恐怖。',
  },
];
