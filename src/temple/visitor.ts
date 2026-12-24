import { imageUrl } from './images';
import type { Gender, Profile } from '../types';

function ageOn(year: number, month: number, day: number, now = new Date()) {
  let age = now.getFullYear() - year;
  const currentMonth = now.getMonth() + 1;
  const currentDay = now.getDate();
  if (currentMonth < month || (currentMonth === month && currentDay < day)) age -= 1;
  return Math.max(0, age);
}

export type AgeBand = 'child' | 'teen' | 'young' | 'middle' | 'elder';
export type VisitorId =
  | 'man-child'
  | 'woman-child'
  | 'man-teen'
  | 'woman-teen'
  | 'man-young'
  | 'woman-young'
  | 'man-middle'
  | 'woman-middle'
  | 'man-elder'
  | 'woman-elder';

export type VisitorLook = {
  id: VisitorId;
  label: string;
  hint: string;
  gender: Gender;
  band: AgeBand;
  portrait: string;
  wash: string;
  incense: string;
};

const KEY = 'luckystar.visitor.v1';

const BAND_LABEL: Record<AgeBand, string> = {
  child: '儿童',
  teen: '少年',
  young: '青年',
  middle: '中年',
  elder: '老年',
};

function look(id: VisitorId, gender: Gender, band: AgeBand, hint: string): VisitorLook {
  const who = gender === 'female' ? 'woman' : 'man';
  return {
    id,
    label: `${BAND_LABEL[band]}${gender === 'female' ? '女' : '男'}香客`,
    hint,
    gender,
    band,
    portrait: imageUrl(`/temple/visitor-${who}-${band}.jpg`, 240),
    wash: `/temple/pov-wash-${who}-${band}.png?v=2`,
    incense: `/temple/pov-incense-${who}-${band}.png`,
  };
}

export const VISITORS: VisitorLook[] = [
  look('man-child', 'male', 'child', '牵衣入寺'),
  look('woman-child', 'female', 'child', '牵衣入寺'),
  look('man-teen', 'male', 'teen', '随喜入寺'),
  look('woman-teen', 'female', 'teen', '随喜入寺'),
  look('man-young', 'male', 'young', '青衣入寺'),
  look('woman-young', 'female', 'young', '素衣入寺'),
  look('man-middle', 'male', 'middle', '稳步入寺'),
  look('woman-middle', 'female', 'middle', '缓步入寺'),
  look('man-elder', 'male', 'elder', '扶杖入寺'),
  look('woman-elder', 'female', 'elder', '缓行入寺'),
];

const LEGACY: Record<string, VisitorId> = {
  'man-elder': 'man-middle',
  'woman-elder': 'woman-middle',
};

export function ageBand(age: number): AgeBand {
  if (age <= 6) return 'child';
  if (age <= 13) return 'teen';
  if (age <= 20) return 'young';
  if (age <= 50) return 'middle';
  return 'elder';
}

export function visitorOf(id: string | null | undefined): VisitorLook | null {
  if (!id) return null;
  return VISITORS.find((item) => item.id === id) ?? VISITORS.find((item) => item.id === LEGACY[id]) ?? null;
}

export function visitorFromProfile(profile: Profile | null | undefined): VisitorLook | null {
  if (!profile) return null;
  const band = ageBand(ageOn(profile.year, profile.month, profile.day));
  const id = `${profile.gender === 'female' ? 'woman' : 'man'}-${band}` as VisitorId;
  return visitorOf(id);
}

export function loadVisitor(): VisitorLook | null {
  try {
    return visitorOf(localStorage.getItem(KEY));
  } catch {
    return null;
  }
}

export function saveVisitor(id: VisitorId) {
  localStorage.setItem(KEY, id);
}

export function syncVisitor(profile: Profile | null | undefined) {
  const next = visitorFromProfile(profile);
  if (next) saveVisitor(next.id);
  return next;
}

export function suggestedVisitor(gender?: Gender | null): VisitorId {
  return gender === 'female' ? 'woman-young' : 'man-young';
}

export function visitorPoses(visitor: VisitorLook) {
  const who = visitor.gender === 'female' ? 'woman' : 'man';
  const band = visitor.band;
  return {
    incense: `/temple/poses/${who}-${band}-incense.jpg`,
    bow: `/temple/poses/${who}-${band}-bow.jpg`,
    kneel: `/temple/poses/${who}-${band}-kneel.jpg`,
    kowtow: `/temple/poses/${who}-${band}-kowtow.jpg`,
    front: `/temple/poses/${who}-${band}-front.jpg`,
  };
}
