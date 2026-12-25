import { prevHall, type HallId } from './catalog';

export type Place = HallId | 'path' | 'map' | `road:${HallId}:${HallId}`;

export type RoadStop = {
  from: HallId;
  to: HallId;
  src: string;
};

export const ROADS: RoadStop[] = [
  { from: 'gate', to: 'office', src: '/temple/road-gate-office.jpg?v=2' },
  { from: 'office', to: 'maitreya', src: '/temple/road-office-maitreya.jpg?v=2' },
  { from: 'maitreya', to: 'mahavira', src: '/temple/road-maitreya-mahavira.jpg?v=1' },
  { from: 'mahavira', to: 'guanyin', src: '/temple/road-mahavira-guanyin.jpg?v=1' },
  { from: 'guanyin', to: 'wenshu', src: '/temple/road-guanyin-wenshu.jpg?v=1' },
  { from: 'wenshu', to: 'wenchang', src: '/temple/road-wenshu-wenchang.jpg?v=1' },
  { from: 'wenchang', to: 'yaoshi', src: '/temple/road-wenchang-yaoshi.jpg?v=2' },
  { from: 'yaoshi', to: 'tower', src: '/temple/road-yaoshi-tower.jpg?v=1' },
  { from: 'tower', to: 'dizang', src: '/temple/road-tower-dizang.jpg?v=1' },
  { from: 'dizang', to: 'wealth', src: '/temple/road-dizang-wealth.jpg?v=2' },
  { from: 'wealth', to: 'pool', src: '/temple/road-wealth-pool.jpg?v=2' },
  { from: 'pool', to: 'library', src: '/temple/road-pool-library.jpg?v=1' },
];

export const MAP_PINS: { id: HallId; step: number; label: string; x: number; y: number; thumb: string }[] = [
  { id: 'gate', step: 1, label: '山门', x: 50, y: 80, thumb: '/temple/gate.jpg?v=12' },
  { id: 'office', step: 2, label: '客堂', x: 17, y: 70, thumb: '/temple/office-yard.jpg?v=9' },
  { id: 'maitreya', step: 3, label: '天王殿', x: 51, y: 49, thumb: '/temple/maitreya-yard.jpg?v=18' },
  { id: 'mahavira', step: 4, label: '大雄宝殿', x: 57, y: 30, thumb: '/temple/mahavira-yard.jpg?v=13' },
  { id: 'guanyin', step: 5, label: '观音阁', x: 31, y: 46, thumb: '/temple/guanyin-yard.jpg?v=14' },
  { id: 'wenshu', step: 6, label: '文殊阁', x: 73, y: 40, thumb: '/temple/wenshu-yard.jpg?v=9' },
  { id: 'wenchang', step: 7, label: '文昌阁', x: 88, y: 46, thumb: '/temple/wenchang-yard.jpg?v=9' },
  { id: 'yaoshi', step: 8, label: '药师殿', x: 27, y: 20, thumb: '/temple/yaoshi-yard.jpg?v=14' },
  { id: 'tower', step: 9, label: '延寿塔', x: 37, y: 11, thumb: '/temple/tower-yard.jpg?v=3' },
  { id: 'dizang', step: 10, label: '地藏殿', x: 44, y: 38, thumb: '/temple/dizang-yard.jpg?v=10' },
  { id: 'wealth', step: 11, label: '财神庙', x: 86, y: 68, thumb: '/temple/wealth-yard.jpg?v=22' },
  { id: 'pool', step: 12, label: '许愿池', x: 72, y: 78, thumb: '/temple/pool.jpg?v=2' },
  { id: 'library', step: 13, label: '藏经阁', x: 16, y: 38, thumb: '/temple/library-yard.jpg?v=10' },
];

export function roadPlace(from: HallId, to: HallId): Place {
  return `road:${from}:${to}`;
}

export function parseRoad(place: Place): { from: HallId; to: HallId } | null {
  if (!place.startsWith('road:')) return null;
  const [, from, to] = place.split(':');
  if (!from || !to) return null;
  return { from: from as HallId, to: to as HallId };
}

export function roadScene(from: HallId, to: HallId) {
  return ROADS.find((item) => item.from === from && item.to === to)
    ?? ROADS.find((item) => item.from === to && item.to === from)
    ?? ROADS[0];
}

export function approachRoad(id: HallId) {
  if (id === 'gate') return null;
  const prev = prevHall(id);
  return prev ? { from: prev, to: id } : null;
}

export function hallLabel(id: HallId) {
  return MAP_PINS.find((item) => item.id === id)?.label ?? id;
}
