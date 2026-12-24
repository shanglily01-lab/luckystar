import { Component, lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import { useAuth } from './auth';
import { loadProfile, saveProfile } from './lib/storage';
import { syncVisitor, visitorFromProfile } from './temple/visitor';
import type { Profile, ViewId } from './types';
import type { Trip } from './temple/Inventory';
import { TempleView } from './temple/TempleView';
import { NightContext, NightFilters } from './temple/NightLights';

const AuthView = lazy(() => import('./views/AuthView').then(m => ({ default: m.AuthView })));
const AccountView = lazy(() => import('./views/AccountView').then(m => ({ default: m.AccountView })));
const ProfileView = lazy(() => import('./views/ProfileView').then(m => ({ default: m.ProfileView })));
const BagView = lazy(() => import('./views/BagView').then(m => ({ default: m.BagView })));
const CheckinView = lazy(() => import('./views/CheckinView').then(m => ({ default: m.CheckinView })));
const AdminView = lazy(() => import('./views/AdminView').then(m => ({ default: m.AdminView })));

let visitSent = false;
const NIGHT_KEY = 'luckystar.temple.night';

export function App() {
  const { session, ready, activate } = useAuth();
  const [history, setHistory] = useState<ViewId[]>(['temple']);
  const view = history[history.length - 1] ?? 'temple';
  const previous = history.length > 1 ? history[history.length - 2] : null;
  const [profile, setProfile] = useState<Profile | null>(() => loadProfile());
  const [flash, setFlash] = useState<{ text: string; temporary?: boolean } | null>(null);
  useEffect(() => {
    if (!flash?.temporary) return;
    const timer = window.setTimeout(() => setFlash(null), 2000);
    return () => window.clearTimeout(timer);
  }, [flash]);
  const trip = useRef<Trip | null>(null);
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
    syncVisitor(profile);
  }, [profile]);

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
        setFlash({ text: '邮箱已激活，注册金币与供品已到账。请填写姓名、生辰和性别。' });
        setHistory(['temple', 'account']);
      })
      .catch((reason) => {
        setFlash({ text: reason instanceof Error ? reason.message : '账户激活未完成' });
        setHistory(['temple', 'auth']);
      });
  }, [ready, activate]);

  function save(next: Profile) {
    const first = !profile;
    saveProfile(next);
    setProfile(next);
    syncVisitor(next);
    setFlash({ text: '资料已保存', temporary: true });
    setHistory(first ? ['temple'] : ['temple', 'account']);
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

  function afterAuth() {
    if (!profile) {
      setFlash({ text: '请于香客簿填写姓名、生辰及性别。保存后将生成八字与头像。' });
      setHistory(['temple', 'account']);
      return;
    }
    back();
  }

  function rememberInvite(code: string) {
    const next = code.trim().toUpperCase();
    setInviteCode(next);
    if (next) sessionStorage.setItem('luckystar.invite', next);
  }

  const loggedIn = Boolean(session?.user);
  const isAdmin = window.location.pathname === '/admin' || window.location.pathname.startsWith('/admin/');

  useEffect(() => {
    if (isAdmin || visitSent) return;
    visitSent = true;
    fetch('/api/visit', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path: `${window.location.pathname}${window.location.search}` || '/' }),
    }).catch(() => undefined);
  }, [isAdmin]);

  if (isAdmin) {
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

  return (
    <div className={view === 'temple' ? 'app is-temple' : 'app'} data-night={view === 'temple' && night}>
      {view === 'temple' && night && <NightFilters />}
      <header className="topbar">
        <div className="frame bar">
          <div className="bar-row">
            <button className="brand" onClick={() => show('temple')}>
              <span className="seal">栖</span>
              <span>
                <strong>栖云寺</strong>
                <small>入寺礼佛</small>
              </span>
            </button>
            {view === 'temple' && (
              <button className="light-switch" type="button" onClick={toggleNight}
                aria-label="夜间模式" aria-pressed={night} title={night ? '切换到日间模式' : '切换到夜间模式'}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                  strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  {night ? <>
                    <circle cx="12" cy="12" r="4" />
                    <path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5" />
                  </> : <path d="M21 14A9 9 0 0 1 10 3a9.1 9.1 0 1 0 11 11Z" />}
                </svg>
                <span>{night ? '日间' : '夜间'}</span>
              </button>
            )}
            {view === 'temple' && loggedIn && profile && (
              <button className="account-chip pack-link" onClick={() => open('bag')} aria-label="打开背包">背包</button>
            )}
            {!ready ? (
              <span className="account-chip">…</span>
            ) : loggedIn ? (
              <button
                className="avatar-btn"
                type="button"
                onClick={() => open('account')}
                aria-label="打开香客簿"
              >
                {look ? <img src={look.portrait} alt="" /> : <span>{session?.user?.username.slice(0, 1)}</span>}
              </button>
            ) : (
              <div className="auth-entry">
                <button className="account-chip" type="button" onClick={() => openAuth('login')}>
                  登录
                </button>
                <button className="account-chip is-register" type="button" onClick={() => openAuth('register')}>
                  注册
                </button>
              </div>
            )}
          </div>
          {view === 'temple' ? null : (
            <nav>
              <button type="button" onClick={() => show('temple')}>
                栖云寺
              </button>
            </nav>
          )}
        </div>
      </header>

      <main className={view === 'temple' ? 'frame is-stage' : 'frame'}>
        {flash && <p role="status" className={flash.temporary ? 'save-notice' : 'flash'}>{flash.text}</p>}
        {previous && view !== 'temple' ? (
          <button className="back" type="button" onClick={back}>
            {previous === 'temple' ? '返回栖云寺' : '返回'}
          </button>
        ) : null}
        <ViewBoundary resetKey={view}>
        <NightContext.Provider value={night}>
        <Suspense fallback={<p role="status">正在加载…</p>}>
        {view === 'temple' ? (
          <TempleView
            profile={profile}
            onLogin={() => openAuth('login')}
            onAccount={() => open('account')}
            onCheckin={() => open('checkin')}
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
            onDone={afterAuth}
          />
        ) : null}
        {view === 'account' ? (
          <AccountView
            profile={profile}
            onLogin={() => openAuth('login')}
            onSave={save}
            onOpen={open}
          />
        ) : null}
        {view === 'profile' ? (
          <ProfileView profile={profile} onLogin={() => openAuth('login')} onSave={save} />
        ) : null}
        {view === 'bag' ? <BagView onLogin={() => openAuth('login')} onCheckin={() => open('checkin')} onTravel={next => { trip.current = next; show('temple'); }} /> : null}
        {view === 'checkin' ? <CheckinView onLogin={() => openAuth('login')} /> : null}
        {view !== 'temple' && view !== 'auth' && view !== 'account' && view !== 'profile' && view !== 'bag' && view !== 'checkin' ? (
          <TempleView
            profile={profile}
            onLogin={() => openAuth('login')}
            onAccount={() => open('account')}
            onCheckin={() => open('checkin')}
          />
        ) : null}
        </Suspense>
        </NightContext.Provider>
        </ViewBoundary>
      </main>
    </div>
  );
}

class ViewBoundary extends Component<{ resetKey: ViewId; children: ReactNode }, { error: string }> {
  state = { error: '' };

  static getDerivedStateFromError(error: unknown) {
    return { error: error instanceof Error ? error.message : '页面暂时无法显示' };
  }

  componentDidUpdate(prev: { resetKey: ViewId }) {
    if (prev.resetKey !== this.props.resetKey && this.state.error) this.setState({ error: '' });
  }

  render() {
    if (this.state.error) {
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
