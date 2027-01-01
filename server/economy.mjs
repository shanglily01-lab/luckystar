export const FEEDBACK_REWARD = 50;
export const COSTS = {
  ziwei: 8,
  bazi: 8,
  west: 8,
  match: 10,
  yijing: 2,
  tarot: 2,
};

export const REWARDS = { register: 50, inviter: 20, checkin: 10 };

export const WELCOME_GOODS = { incense: 3, water: 3, paper: 3 };

const halls = ['maitreya', 'mahavira', 'guanyin', 'wenshu', 'wenchang', 'yaoshi', 'dizang', 'wealth'];
const goods = (id, name, coins, kind, usage, places = halls) => ({ id, name, coins, kind, usage, places });

export const TEMPLE_GOODS = [
  goods('incense', '清香一炉', 5, 'ritual', '八座殿院的香炉前，点燃并插上三支清香，消耗一炉。'),
  goods('sandal', '檀香一炉', 15, 'ritual', '八座殿院的香炉前，点燃并插上三支檀香，消耗一炉。'),
  goods('paper', '纸钱一把', 10, 'ritual', '在天王殿、大雄宝殿、地藏殿或财神庙的化宝炉焚化，也可供给地藏殿往生牌。', ['dizang','wealth','maitreya','mahavira']),
  goods('ribbon', '许愿红绸一条', 10, 'ritual', '在许愿池写下心愿，系一条红绸。还愿免费。', ['pool']),
  goods('memorial', '往生牌', 50, 'ritual', '在地藏殿填写故人姓名，立一块往生牌。之后可免费寄语。', ['dizang']),
  goods('water', '清水一碗', 2, 'offer', '进入任一供养殿堂，点「供养」奉上清水，本次参拜可见。'),
  goods('flower', '鲜花一束', 5, 'offer', '在殿内点「供养」，将鲜花摆上供桌，本次参拜可见。'),
  goods('fruit', '鲜果一份', 5, 'offer', '在殿内点「供养」，将鲜果摆上供桌，本次参拜可见。'),
  goods('candle', '蜡烛一对', 5, 'offer', '在殿内点「供养」，点亮一对红烛，本次参拜可见。'),
  goods('oil', '香油一盏', 20, 'offer', '在殿内点「供养」点灯，持续 7 天。每次添油再延长 7 天。'),
  goods('lotus', '莲花灯', 10, 'offer', '在许愿池点一盏漂浮莲灯，或在地藏殿内供灯，本次参拜可见。', ['pool','dizang']),
  ...Object.entries({ sakyamuni:'释迦牟尼', maitreya:'弥勒', guanyin:'观音', wenshu:'文殊', yaoshi:'药师', dizang:'地藏' })
    .map(([key,name]) => goods('figure-'+key, name+'小佛像', 80, 'figure', '在背包点「请入」，将'+name+'像供奉在「我的佛龛」，每种限一尊。', ['personal'])),
  // Preserve existing inventory. Paid entitlements will have their own settlement path.
  goods('shrine', '供奉牌', null, 'premium', '延寿塔 · 入塔选择龛位，可用金币或赠牌供奉', ['tower']),
];

export const FEATURE_LABEL = {
  ziwei: '紫微斗数',
  bazi: '八字命盘',
  west: '西洋占星',
  match: '姻缘合盘',
  yijing: '易经问事',
  tarot: '塔罗三牌',
};

export function todayKey(date=new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Shanghai' }).format(date);
}
