export const COSTS = {
  ziwei: 8,
  bazi: 8,
  west: 8,
  match: 10,
  yijing: 2,
  tarot: 2,
};

export const REWARDS = {
  register: 30,
  invitee: 20,
  inviter: 40,
  checkin: 8,
};

export const TEMPLE_GOODS = [
  { id: 'incense', name: '清香一炉', coins: 10 },
  { id: 'sandal', name: '檀香一炉', coins: 30 },
  { id: 'candle', name: '蜡烛一对', coins: 10 },
  { id: 'oil', name: '香油一盏', coins: 20 },
  { id: 'flower', name: '鲜花一束', coins: 10 },
  { id: 'fruit', name: '鲜果一份', coins: 10 },
  { id: 'water', name: '净水一杯', coins: 6 },
  { id: 'paper', name: '纸钱一份', coins: 10 },
  { id: 'ribbon', name: '许愿红绸一条', coins: 15 },
  { id: 'shrine', name: '生祠牌', coins: 2000 },
  { id: 'memorial', name: '往生牌', coins: 50 },
  { id: 'lotus', name: '莲花灯', coins: 30 },
  { id: 'figure-sakyamuni', name: '释迦牟尼小佛像', coins: 80 },
  { id: 'figure-maitreya', name: '弥勒小佛像', coins: 80 },
  { id: 'figure-guanyin', name: '观音小佛像', coins: 80 },
  { id: 'figure-wenshu', name: '文殊小佛像', coins: 80 },
  { id: 'figure-yaoshi', name: '药师小佛像', coins: 80 },
  { id: 'figure-dizang', name: '地藏小佛像', coins: 80 },
];

export const FEATURE_LABEL = {
  ziwei: '紫微斗数',
  bazi: '八字命盘',
  west: '西洋占星',
  match: '姻缘合盘',
  yijing: '易经问事',
  tarot: '塔罗三牌',
};

export function todayKey() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Shanghai' }).format(new Date());
}
