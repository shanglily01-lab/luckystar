export type Deity = 'guanyin' | 'maitreya';

export type Shrine = {
  deity?: Deity;
  id: string;
  relation: string;
  name: string;
  hope: string;
  prayer: string;
  illness: string;
  from: string;
  until: string;
  slot: number;
  withdrawn: boolean;
};

export type Memorial = {
  id: string;
  relation: string;
  name: string;
  prayer: string;
};

export type Letter = {
  id: string;
  memorialId: string;
  body: string;
  at: string;
};

export type Wish = {
  id: string;
  kind: string;
  body: string;
  public: boolean;
  done: boolean;
  at: string;
};

export type Rite = {
  memorialId?: string;
  id: string;
  hall: string;
  incense: string;
  wish: string;
  at: string;
};

export type Book = {
  shrines: Shrine[];
  memorials: Memorial[];
  letters: Letter[];
  wishes: Wish[];
  rites: Rite[];
  figures: string[];
};

const KEY = 'luckystar.temple.v1';
const empty = (): Book => ({ shrines: [], memorials: [], letters: [], wishes: [], rites: [], figures: [] });

const bookStorage = (user: string) => user === 'guest' ? sessionStorage : localStorage;

export function loadBook(user:string): Book {
  try {
    const raw = bookStorage(user).getItem(user?KEY+'.'+user:KEY);
    if (!raw) return empty();
    return { ...empty(), ...JSON.parse(raw) };
  } catch {
    return empty();
  }
}

export function saveBook(book: Book,user:string) {
  bookStorage(user).setItem(KEY+'.'+user, JSON.stringify(book));
}

export function addYear(iso: string) {
  const date = new Date(iso);
  const year = date.getFullYear() + 1;
  const month = date.getMonth();
  const day = date.getDate();
  const last = new Date(year, month + 1, 0).getDate();
  date.setFullYear(year, month, Math.min(day, last));
  return date.toISOString();
}

export function activeShrines(book: Book, now = Date.now()) {
  return book.shrines.filter((item) => !item.withdrawn && new Date(item.until).getTime() > now);
}
