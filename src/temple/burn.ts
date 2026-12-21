const KEY = 'luckystar.burn';
const NOTICE_KEY = 'luckystar.burn.noticed';
export const BURN_MS = 5 * 60 * 1000;

export type BurnMap = Record<string, number>;

export function loadBurns(): BurnMap {
  try {
    const raw = JSON.parse(sessionStorage.getItem(KEY) || '{}') as BurnMap;
    return raw && typeof raw === 'object' ? raw : {};
  } catch {
    return {};
  }
}

export function saveBurns(next: BurnMap) {
  sessionStorage.setItem(KEY, JSON.stringify(next));
}

export function markBurn(hall: string, at = Date.now()): BurnMap {
  const next = { ...loadBurns(), [hall]: at };
  saveBurns(next);
  return next;
}

export function loadNoticed(): string[] {
  try {
    const raw = JSON.parse(sessionStorage.getItem(NOTICE_KEY) || '[]') as string[];
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

export function markNoticed(hall: string): string[] {
  const next = loadNoticed().includes(hall) ? loadNoticed() : [...loadNoticed(), hall];
  sessionStorage.setItem(NOTICE_KEY, JSON.stringify(next));
  return next;
}

export function clearBurns() {
  sessionStorage.removeItem(KEY);
  sessionStorage.removeItem(NOTICE_KEY);
}

export function burnState(at: number | undefined, now = Date.now()): 'none' | 'lit' | 'spent' {
  if (!at) return 'none';
  return now - at >= BURN_MS ? 'spent' : 'lit';
}

export function loadBowed(): string[] {
  try {
    const raw = JSON.parse(sessionStorage.getItem('luckystar.bowed') || '[]') as string[];
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

export function saveBowed(next: string[]) {
  sessionStorage.setItem('luckystar.bowed', JSON.stringify(next));
}

export function clearBowed() {
  sessionStorage.removeItem('luckystar.bowed');
  for (const key of Object.keys(sessionStorage)) {
    if (key.startsWith('luckystar.kneel.')) sessionStorage.removeItem(key);
  }
}
