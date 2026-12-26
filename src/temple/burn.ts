const KEY = 'luckystar.burn';
const NOTICE_KEY = 'luckystar.burn.noticed';
export const BURN_MS = 5 * 60 * 1000;

export type BurnMap = Record<string, number>;

export function loadBurns(uid:string): BurnMap {
  try {
    const raw = JSON.parse(sessionStorage.getItem(KEY+'.'+uid) || '{}') as BurnMap;
    return raw && typeof raw === 'object' ? raw : {};
  } catch {
    return {};
  }
}

export function saveBurns(uid:string,next: BurnMap) {
  sessionStorage.setItem(KEY+'.'+uid, JSON.stringify(next));
}

export function markBurn(uid:string,hall: string, at = Date.now()): BurnMap {
  const next = { ...loadBurns(uid), [hall]: at };
  saveBurns(uid,next);
  return next;
}

export function loadNoticed(uid:string): string[] {
  try {
    const raw = JSON.parse(sessionStorage.getItem(NOTICE_KEY+'.'+uid) || '[]') as string[];
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

export function markNoticed(uid:string,hall: string): string[] {
  const next = loadNoticed(uid).includes(hall) ? loadNoticed(uid) : [...loadNoticed(uid), hall];
  sessionStorage.setItem(NOTICE_KEY+'.'+uid, JSON.stringify(next));
  return next;
}

export function clearBurns(uid:string) {
  sessionStorage.removeItem(KEY+'.'+uid);
  sessionStorage.removeItem(NOTICE_KEY+'.'+uid);
}

export function burnState(at: number | undefined, now = Date.now()): 'none' | 'lit' | 'spent' {
  if (!at) return 'none';
  return now - at >= BURN_MS ? 'spent' : 'lit';
}

export function loadBowed(uid:string): string[] {
  try {
    const raw = JSON.parse(sessionStorage.getItem('luckystar.bowed'+'.'+uid) || '[]') as string[];
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

export function saveBowed(uid:string,next: string[]) {
  sessionStorage.setItem('luckystar.bowed'+'.'+uid, JSON.stringify(next));
}

export function clearBowed(uid:string) {
  sessionStorage.removeItem('luckystar.bowed'+'.'+uid);
  for (const key of Object.keys(sessionStorage)) {
    if (key.startsWith('luckystar.kneel.')) sessionStorage.removeItem(key);
  }
}
