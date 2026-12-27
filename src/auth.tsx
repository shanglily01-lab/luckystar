import { HALLS, type HallId } from './temple/catalog';
import { TEMPLE_GOODS } from '../server/economy.mjs';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

export type AccountUser = {
  id: string;
  username: string;
  email: string;
  inviteCode: string;
  createdAt: string;
};

export type PendingMail = {
  pending: true;
  email: string;
  mailed: boolean;
  activatePath?: string;
  mailError?: string;
  code?: string;
};

export type Goods = {
  id: string; name: string; coins: number | null; count: number;
  kind: 'ritual' | 'offer' | 'figure' | 'premium';
  usage: string;
  places?: (HallId | 'personal')[];
  place?: string | string[];
};
export type ItemUse = { id: string; goodsId: string; hall: string; at: string; until?: string };
export type Session = {
  user: AccountUser | null;
  announcement?:string;
  balance: number;
  checkedInToday: boolean;
  invited: { username: string; at: string; reward?:number }[];
  unlocks: string[];
  costs: Record<string, number>;
  rewards: { register: number; inviter: number; checkin: number };
  ledger: { delta: number; reason: string; at: string }[];
  bag: Goods[];
  itemUses: ItemUse[];
  lights: ItemUse[];
  figures: string[];
};

type AuthValue = {
  session: Session | null;
  ready: boolean;
  offline: boolean;
  refresh: () => Promise<void>;
  register: (input: { username: string; password: string; email: string; inviteCode?: string }) => Promise<PendingMail>;
  resend: (email: string) => Promise<PendingMail>;
  verify: (input: { email: string; code: string }) => Promise<void>;
  activate: (token: string) => Promise<void>;
  login: (input: { username: string; password: string }) => Promise<void>;
  logout: () => Promise<void>;
  checkin: () => Promise<number | undefined>;
  unlock: (feature: string) => Promise<void>;
  exchangeTemple: (goodsId: string, quantity?:number) => Promise<void>;
  consumeTemple: (goodsId: string, hall: string) => Promise<void>;
};

const AuthContext = createContext<AuthValue | null>(null);

export async function request<T>(path: string, body?: unknown): Promise<T> {
  const response = await fetch(path, {
    signal: typeof AbortSignal.timeout==='function'?AbortSignal.timeout(15000):undefined,
    method: body ? 'POST' : 'GET',
    credentials: 'include',
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await response.json().catch(() => null);
  if (!data || typeof data !== 'object') throw new Error('未收到有效回执，请刷新并核对余额及背包。');
  if (!response.ok) throw new Error(typeof data.error === 'string' ? data.error : '请求失败');
  return data as T;
}

const destinations = new Set<string>(['personal', ...HALLS.map(hall => hall.id)]);

// Accept legacy place, current places, or a partial item without either field.
// Only use known destinations when building labels and travel buttons.
export function goodsPlaces(item: Goods): (HallId | 'personal')[] {
  for (const raw of [item.places, item.place, TEMPLE_GOODS.find(g => g.id === item.id)?.places]) {
    const values = typeof raw === 'string' ? [raw] : raw;
    if (!Array.isArray(values)) continue;
    if (!values.length) return [];
    const valid = values.filter((id): id is HallId | 'personal' => typeof id === 'string' && destinations.has(id));
    if (valid.length) return [...new Set(valid)];
  }
  return [];
}

// Older API versions only return id, name, coins and count. Never replace
// a server price or balance with a client default.
function withGoodsInfo(session: Session | null): Session | null {
  if (!session) return null;
  const bag = (Array.isArray(session.bag) ? session.bag : []).map(item => {
    const info = TEMPLE_GOODS.find(goods => goods.id === item.id);
    return {
      ...item,
      kind: info?.kind === 'premium' ? info.kind : item.kind ?? info?.kind ?? 'ritual',
      usage: item.usage ?? info?.usage ?? '',
    };
  });
  // Legacy snapshots can omit inventory history even when the bag is populated.
  return {
    ...session, bag,
    lights: Array.isArray(session.lights) ? session.lights : [],
    itemUses: Array.isArray(session.itemUses) ? session.itemUses : [],
    figures: Array.isArray(session.figures) ? session.figures : [],
  };
}

class BroadcastChannelSafe {
  channel?:BroadcastChannel;
  constructor(){
    try { this.channel=new BroadcastChannel('temple.session') } catch { /* unsupported or restricted */ }
  }
}
function notifyAccountChange(){
  const {channel}=new BroadcastChannelSafe();
  channel?.postMessage('changed');channel?.close();
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [rawSession, setSession] = useState<Session | null>(null);
  const session = useMemo(() => withGoodsInfo(rawSession), [rawSession]);
  const [ready, setReady] = useState(false);
  const [offline, setOffline] = useState(false);

  async function refresh() {
    try {
      setSession(await request<Session>('/api/me'));
      setOffline(false);
    } catch {
      setOffline(true);
    }
  }

  useEffect(() => {
    refresh().finally(() => setReady(true));
  }, []);

  useEffect(()=>{
    let day = Math.floor((Date.now()+28800000)/86400000);
    function check(){
      const now=Math.floor((Date.now()+28800000)/86400000);
      if(!document.hidden&&(now!==day||!session||offline)){day=now;void refresh()}
    }
    const timer=setInterval(check,30000);
    const changes=new BroadcastChannelSafe();
    if(changes.channel)changes.channel.onmessage=()=>void refresh();
    document.addEventListener('visibilitychange',check);
    window.addEventListener('online',check);
    return ()=>{changes.channel?.close();clearInterval(timer);document.removeEventListener('visibilitychange',check);window.removeEventListener('online',check)};
  },[offline,session]);

  async function register(input: { username: string; password: string; email: string; inviteCode?: string }) {
    const pending = await request<PendingMail>('/api/auth/register', input);
    setOffline(false);
    return pending;
  }

  async function resend(email: string) {
    return request<PendingMail>('/api/auth/resend', { email });
  }

  async function verify(input: { email: string; code: string }) {
    setSession(await request<Session>('/api/auth/verify', input));
    notifyAccountChange();
    setOffline(false);
  }

  async function activate(token: string) {
    setSession(await request<Session>('/api/auth/activate', { token }));
    notifyAccountChange();
    setOffline(false);
  }

  async function login(input: { username: string; password: string }) {
    setSession(await request<Session>('/api/auth/login', input));
    notifyAccountChange();
    setOffline(false);
  }

  async function logout() {
    setSession(await request<Session>('/api/auth/logout', {}));
    notifyAccountChange();
  }

  async function checkin() {
    const next=await request<Session>('/api/checkin', {});
    setSession(next);
    return next.ledger?.[0]?.delta ?? next.rewards?.checkin;
  }

  async function unlock(feature: string) {
    setSession(await request<Session>('/api/unlock', { feature }));
  }

  async function trade(path:string, args:Record<string,unknown>) {
    const userId=session?.user?.id;
    if(!userId) throw new Error('请先登录');
    const requestId=Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('');
    const send=()=>request<Session>(path,{...args,userId,requestId});
    try{return await send()}catch(error){
      if(!(error instanceof TypeError||error instanceof DOMException)) throw error;
      try{return await send()}catch{throw new Error('交易回执未确认，请刷新核对余额及背包，勿重复操作。')}
    }
  }
  async function exchangeTemple(goodsId: string,quantity=1) {
    const next = await trade('/api/temple/exchange',{goodsId,quantity,price:session?.bag.find(g=>g.id===goodsId)?.coins});
    if (!Array.isArray(next.bag) || !Number.isFinite(next.balance)) {
      throw new Error('兑换回执不完整，请刷新并核对余额及背包。');
    }
    setSession(next);
  }

  async function consumeTemple(goodsId: string, hall: string) {
    setSession(await trade('/api/temple/consume',{ goodsId, hall }));
  }

  return (
    <AuthContext.Provider value={{ session, ready, offline, refresh, register, resend, verify, activate, login, logout, checkin, unlock, exchangeTemple, consumeTemple }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error('账户尚未接上');
  return value;
}

export function useDailyCheckin(notify:(text:string)=>void) {
  const {session,checkin,refresh}=useAuth();
  const [pending,setPending]=useState(false);
  const amount=session?.rewards?.checkin;
  const label=pending?'签到中…':session?.checkedInToday?'今日已签到':amount==null?'签到':'签到 +'+amount+' 金币';
  async function sign(){
    if(pending||!session?.user||session.checkedInToday)return;
    setPending(true);
    notify('');
    try{
      const reward=await checkin();
      notify(reward==null?'签到成功':'签到成功，获得 '+reward+' 金币');
    }catch(error){
      notify(error instanceof Error?error.message:'签到失败，请重试');
      await refresh();
    }finally{setPending(false)}
  }
  return {sign,pending,label,disabled:pending||!!session?.checkedInToday};
}
