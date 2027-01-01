import {useTranslate, useEnglish, toggleLanguage} from './language';
import { panoramaSrc } from './temple/images';
import { SoundSwitch } from './temple/HallSound';
import { Component, lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import { useAuth } from './auth';
import { loadProfile, saveProfile } from './lib/storage';
import { visitorFromProfile } from './temple/visitor';
import type { Profile, ViewId } from './types';
import type { Trip } from './temple/Inventory';
import { TempleView } from './temple/TempleView';
import { NightContext, NightFilters } from './temple/NightLights';

const AccountView = lazy(() => import('./views/AccountView').then(m => ({ default: m.AccountView })));
const AuthView = lazy(() => import('./views/AuthView').then(m => ({ default: m.AuthView })));
const ProfileView = lazy(() => import('./views/ProfileView').then(m => ({ default: m.ProfileView })));
const BagView = lazy(() => import('./views/BagView').then(m => ({ default: m.BagView })));
const CheckinView = lazy(() => import('./views/CheckinView').then(m => ({ default: m.CheckinView })));
const AdminView = lazy(() => import('./views/AdminView').then(m => ({ default: m.AdminView })));

// Read once outside React so StrictMode cannot consume a pending retry twice.
const retryView: unknown = window.history.state?.retryView;
const initialViews: ViewId[] = ['temple'];
if (retryView === 'account' || retryView === 'profile' || retryView === 'bag' || retryView === 'checkin' || retryView === 'auth') {
  initialViews.push(retryView);
  window.history.replaceState({...window.history.state, retryView:null}, '');
}

const NIGHT_KEY = 'luckystar.temple.night';

export function AdminApp() {
  return (
    <div className="app">
      <header className="topbar">
        <div className="frame bar">
          <div className="bar-row">
            <a className="brand" href="/">
              <span className="seal">栖</span>
              <span>
                <strong>栖云寺</strong>
                <small>后台管理</small>
              </span>
            </a>
          </div>
        </div>
      </header>
      <main className="frame">
        <Suspense fallback={<p role="status">正在加载管理页面…</p>}><AdminView /></Suspense>
      </main>
    </div>
  );
}

export function App() {
  const tr = useTranslate();
  const english = useEnglish();
  const { session, ready, activate } = useAuth();
  const [history, setHistory] = useState<ViewId[]>(initialViews);
  const view = history[history.length - 1] ?? 'temple';
  const previous = history.length > 1 ? history[history.length - 2] : null;
  const uid=session?.user?.id;
  const profileKey='luckystar.profile.v1.'+uid;
  const profile=uid?loadProfile(profileKey):null;
  const [flash, setFlash] = useState<{ text: string; temporary?: boolean } | null>(null);
  useEffect(() => {
    if (!flash?.temporary) return;
    const timer = window.setTimeout(() => setFlash(null), 2000);
    return () => window.clearTimeout(timer);
  }, [flash]);
  const trip = useRef<Trip | null>(null);
  const [entranceCount, setEntranceCount] = useState(()=>100 + Math.floor(Math.random()*101));
  const [templeHome, setTempleHome] = useState(0);
  const [night, setNight] = useState(() => {
    try { return localStorage.getItem(NIGHT_KEY) === '1'; }
    catch { return false; }
  });

  function toggleNight() {
    setNight(!night);
    try { localStorage.setItem(NIGHT_KEY, night ? '0' : '1'); }
    catch { /* The switch still works when browser storage is disabled. */ }
  }
  const activating = useRef(false);
  const [inviteCode, setInviteCode] = useState(() => {
    const fromUrl = new URLSearchParams(window.location.search).get('invite')?.trim().toUpperCase() || '';
    if (fromUrl) sessionStorage.setItem('luckystar.invite', fromUrl);
    return fromUrl || sessionStorage.getItem('luckystar.invite') || '';
  });
  const [authMode, setAuthMode] = useState<'login' | 'register'>(() => (inviteCode ? 'register' : 'login'));
  const look = visitorFromProfile(profile);



  useEffect(() => {
    if (!ready || activating.current) return;
    const params = new URLSearchParams(window.location.search);
    const token = params.get('activate');
    if (!token) return;
    activating.current = true;
    activate(token)
      .then(() => {
        params.delete('activate');
        const query = params.toString();
        window.history.replaceState({}, '', query ? `${window.location.pathname}?${query}` : window.location.pathname);
        setFlash({ text: '邮箱已激活，注册金币与供品已到账。', temporary: true });
        setHistory(['temple']);
      })
      .catch((reason) => {
        setFlash({ text: reason instanceof Error ? reason.message : '账户激活未完成' });
        setHistory(['temple', 'auth']);
      });
  }, [ready, activate]);

  function save(next: Profile) {
    if(!uid) return;
    saveProfile(next,profileKey);
    setFlash({ text: '资料已保存', temporary: true });
    setHistory(['temple', 'account']);
  }

  function open(next: ViewId) {
    setFlash(null);
    setHistory((prev) => (prev[prev.length - 1] === next ? prev : [...prev, next]));
  }

  function back() {
    setFlash(null);
    setHistory((prev) => (prev.length > 1 ? prev.slice(0, -1) : ['temple']));
  }

  function show(next: ViewId) {
    setFlash(null);
    if (next === 'temple') {
      setHistory(['temple']);
      setTempleHome((n) => n + 1);
      return;
    }
    setHistory((prev) => (prev[prev.length - 1] === next ? prev : [...prev, next]));
  }

  function openAuth(mode: 'login' | 'register' = 'login') {
    setAuthMode(mode);
    open('auth');
  }


  function rememberInvite(code: string) {
    const next = code.trim().toUpperCase();
    setInviteCode(next);
    if (next) sessionStorage.setItem('luckystar.invite', next);
  }

  const loggedIn = Boolean(session?.user);

  // Keep the receipt in this document only. A shared IP cannot identify an account.
  const visit = useRef<{account?:string; receipt:Promise<string | undefined>} | null>(null);
  useEffect(() => {
    if (!ready) return;
    const prior = visit.current;
    if (prior && (!uid || prior.account === uid)) return;
    const receipt = (async () => {
      const previous = prior ? await prior.receipt : undefined;
      const response = await fetch('/api/visit', {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({path: window.location.pathname, receipt: previous}),
      });
      if (!response.ok) return;
      const data = await response.json();
      if (Number.isSafeInteger(data.entranceCount) && data.entranceCount >= 100) setEntranceCount(data.entranceCount);
      return data.receipt as string | undefined;
    })().catch(() => undefined);
    visit.current = {account: uid, receipt};
  }, [ready, uid]);

  return (
    <div className={view === 'temple' ? 'app is-temple' : view === 'auth' ? 'app is-auth' : 'app'} data-night={view === 'temple' && night}>
      {view === 'temple' && night && <NightFilters />}
      <header className="topbar">
        <div className="frame bar">
          <div className="bar-row">
            <button className="brand" aria-label={tr('栖云寺')} onClick={() => show('temple')}>
              <span className="seal">栖</span>
              <span>
                <strong>{tr('栖云寺')}</strong>
                <small>{tr('入寺礼佛')}</small>
              </span>
            </button>
            {view === 'temple' && (
              <button className="light-switch" type="button" onClick={toggleNight}
                aria-label={tr('夜间模式')} aria-pressed={night} title={tr(night ? '切换到日间模式' : '切换到夜间模式')}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                  strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  {night ? <>
                    <circle cx="12" cy="12" r="4" />
                    <path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5" />
                  </> : <path d="M21 14A9 9 0 0 1 10 3a9.1 9.1 0 1 0 11 11Z" />}
                </svg>
                <span>{tr(night ? '日间' : '夜间')}</span>
              </button>
            )}
            {view === 'temple' && <SoundSwitch />}
            <button type="button" className="language-switch" onClick={toggleLanguage}
              lang={english ? 'zh-CN' : 'en'} title={english ? '切换到中文' : 'Switch to English'}>
              {english ? '中文' : 'English'}
            </button>
            {view === 'temple' && loggedIn && (
              <button className="account-chip pack-link" onClick={() => open('bag')} aria-label={tr('打开背包')}>{tr('背包')}</button>
            )}
            {view === 'auth' ? (
              <button className="auth-back" type="button" onClick={back}>{tr('← 返回')}</button>
            ) : !ready ? (
              <span className="account-chip">…</span>
            ) : loggedIn ? (
              <button
                className="avatar-btn"
                type="button"
                onClick={() => open('account')}
                aria-label={tr('打开香客簿')}
              >
                {look ? <img src={look.portrait} alt="" /> : <span>{session?.user?.username.slice(0, 1)}</span>}
              </button>
            ) : (
              <div className="auth-entry">
                <button className="account-chip" type="button" onClick={() => openAuth('login')}>
                  {tr('登录')}
                </button>
                <button className="account-chip is-register" type="button" onClick={() => openAuth('register')}>
                  {tr('注册')}
                </button>
              </div>
            )}
          </div>
          {view === 'temple' || view === 'auth' ? null : (
            <nav>
              <button type="button" onClick={() => show('temple')}>
                {tr('栖云寺')}
              </button>
            </nav>
          )}
        </div>
      </header>

      <main className={view === 'temple' ? 'frame is-stage' : 'frame'}>
        {flash && <p role="status" className={flash.temporary ? 'save-notice' : 'flash'}>{flash.text}</p>}
        {previous && view !== 'temple' && view !== 'auth' ? (
          <button className="back" type="button" onClick={back}>
            {tr(previous === 'temple' ? '返回栖云寺' : '返回')}
          </button>
        ) : null}
        <ViewBoundary resetKey={view} reloadLabel={tr('重新加载')}>
        <NightContext.Provider value={night}>
        <Suspense fallback={<p role="status">正在加载…</p>}>
        {view==='temple'&&!ready?<section className="temple is-stage"><img className="facade" src={panoramaSrc} alt="栖云寺全景" style={{width:'100%',aspectRatio:'16/9'}}/><p role="status" className="map-caption">正在开启山门…</p></section>:view === 'temple' ? (
          <TempleView key={uid??"guest"}
            profile={profile}
            onLogin={() => openAuth('login')}
            onCheckin={() => open('checkin')}
            entranceCount={entranceCount}
            homeKey={templeHome}
            trip={trip.current}
            onArrive={() => { trip.current = null; }}
          />
        ) : null}
        {view === 'auth' ? (
          <AuthView
            initialMode={authMode}
            inviteCode={inviteCode}
            onInviteCode={rememberInvite}
            onDone={back}
          />
        ) : null}
        {view === 'account' ? (
          <AccountView key={uid??"guest"}
            profile={profile}
            onLogin={() => openAuth('login')}
            onOpen={open}
          />
        ) : null}
        {view === 'profile' ? (
          <ProfileView profile={profile} onLogin={() => openAuth('login')} onSave={save} />
        ) : null}
        {view === 'bag' ? <BagView onLogin={() => openAuth('login')} onCheckin={() => open('checkin')} onTravel={next => { trip.current = next; show('temple'); }} /> : null}
        {view === 'checkin' ? <CheckinView onLogin={() => openAuth('login')} /> : null}
        {view !== 'temple' && view !== 'auth' && view !== 'account' && view !== 'profile' && view !== 'bag' && view !== 'checkin' ? (
          <TempleView key={uid??"guest"}
            profile={profile}
            onLogin={() => openAuth('login')}
            onCheckin={() => open('checkin')}
            entranceCount={entranceCount}
          />
        ) : null}
        </Suspense>
        </NightContext.Provider>
        </ViewBoundary>
      </main>
    </div>
  );
}

class ViewBoundary extends Component<{ resetKey: ViewId; reloadLabel: string; children: ReactNode }, { error: string }> {
  state = { error: '' };

  static getDerivedStateFromError(error: unknown) {
    return { error: error instanceof Error ? error.message : '页面暂时无法显示' };
  }

  componentDidUpdate(prev: { resetKey: ViewId }) {
    if (prev.resetKey !== this.props.resetKey && this.state.error) this.setState({ error: '' });
  }

  render() {
    if (this.state.error) {
      if (/dynamically imported module|importing a module script|module script failed|unable to preload css|loading chunk/i.test(this.state.error)) {
        return <section className="sheet">
          <h1>页面加载未完成</h1>
          <p>页面可能已更新，或网络连接暂时中断。请重新加载后继续。</p>
          <button className="primary" type="button" onClick={()=>{
            window.history.replaceState({...window.history.state, retryView:this.props.resetKey}, '');
            window.location.reload();
          }}>{this.props.reloadLabel}</button>
        </section>;
      }
      return (
        <section className="sheet">
          <h1>页面暂时无法显示</h1>
          <p>{this.state.error}</p>
        </section>
      );
    }
    return this.props.children;
  }
}
