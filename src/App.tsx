import { Component, useEffect, useRef, useState, type ReactNode } from 'react';
import { useAuth } from './auth';
import { findCity } from './data/cities';
import { AuthView } from './views/AuthView';
import { AccountView } from './views/AccountView';
import { loadProfile, saveProfile } from './lib/storage';
import { syncVisitor, visitorFromProfile } from './temple/visitor';
import type { Profile, ViewId } from './types';
import { TempleView } from './temple/TempleView';

export function App() {
  const { session, ready, activate } = useAuth();
  const [history, setHistory] = useState<ViewId[]>(['temple']);
  const view = history[history.length - 1] ?? 'temple';
  const previous = history.length > 1 ? history[history.length - 2] : null;
  const [profile, setProfile] = useState<Profile | null>(() => loadProfile());
  const [flash, setFlash] = useState('');
  const activating = useRef(false);
  const [inviteCode, setInviteCode] = useState(() => {
    const fromUrl = new URLSearchParams(window.location.search).get('invite')?.trim().toUpperCase() || '';
    if (fromUrl) sessionStorage.setItem('luckystar.invite', fromUrl);
    return fromUrl || sessionStorage.getItem('luckystar.invite') || '';
  });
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
        setFlash('邮箱已激活，注册金币已到账。请点右上角头像登记姓名、生辰和性别。');
        setHistory(['temple', 'account']);
      })
      .catch((reason) => {
        setFlash(reason instanceof Error ? reason.message : '激活没有完成');
        setHistory(['temple', 'auth']);
      });
  }, [ready, activate]);

  function save(next: Profile) {
    saveProfile(next);
    setProfile(next);
    syncVisitor(next);
    setFlash('资料已保存，八字和头像已按生辰生成。');
    setHistory(['temple', 'account']);
  }

  function open(next: ViewId) {
    setHistory((prev) => (prev[prev.length - 1] === next ? prev : [...prev, next]));
  }

  function back() {
    setHistory((prev) => (prev.length > 1 ? prev.slice(0, -1) : ['temple']));
  }

  function show(next: ViewId) {
    setHistory(next === 'temple' ? ['temple'] : ['temple', next]);
  }

  function openAuth() {
    open('auth');
  }

  function afterAuth() {
    if (!profile) {
      setFlash('请登记姓名、出生年月日和性别。保存后会生成八字，并按年龄设定头像。');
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

  const cityName = profile ? findCity(profile.cityId).name : '';
  const loggedIn = Boolean(session?.user);

  return (
    <div className={view === 'temple' ? 'app is-temple' : 'app'}>
      <header className="topbar">
        <div className="frame bar">
          <div className="bar-row">
            <button className="brand" onClick={() => show('temple')}>
              <span className="seal">星</span>
              <span>
                <strong>幸运星</strong>
                <small>栖云寺礼佛</small>
              </span>
            </button>
            {!ready ? (
              <span className="account-chip">…</span>
            ) : loggedIn ? (
              <button
                className="avatar-btn"
                type="button"
                onClick={() => open('account')}
                aria-label="打开设置"
              >
                {look ? <img src={look.portrait} alt="" /> : <span>{session?.user?.username.slice(0, 1)}</span>}
              </button>
            ) : (
              <button className="account-chip" type="button" onClick={openAuth}>
                登录
              </button>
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
        {flash ? <p className="flash">{flash}</p> : null}
        {previous && view !== 'temple' ? (
          <button className="back" type="button" onClick={back}>
            {previous === 'temple' ? '返回栖云寺' : '返回'}
          </button>
        ) : null}
        <ViewBoundary resetKey={view}>
        {view === 'temple' ? <TempleView profile={profile} onLogin={openAuth} onAccount={() => open('account')} /> : null}
        {view === 'auth' ? (
          <AuthView
            inviteCode={inviteCode}
            onInviteCode={rememberInvite}
            onDone={afterAuth}
          />
        ) : null}
        {view === 'account' ? (
          <AccountView profile={profile} cityName={cityName} onLogin={openAuth} onSave={save} />
        ) : null}
        {view !== 'temple' && view !== 'auth' && view !== 'account' ? (
          <TempleView profile={profile} onLogin={openAuth} onAccount={() => open('account')} />
        ) : null}
        </ViewBoundary>
      </main>
    </div>
  );
}

class ViewBoundary extends Component<{ resetKey: ViewId; children: ReactNode }, { error: string }> {
  state = { error: '' };

  static getDerivedStateFromError(error: unknown) {
    return { error: error instanceof Error ? error.message : '这一页没有排出来' };
  }

  componentDidUpdate(prev: { resetKey: ViewId }) {
    if (prev.resetKey !== this.props.resetKey && this.state.error) this.setState({ error: '' });
  }

  render() {
    if (this.state.error) {
      return (
        <section className="sheet">
          <h1>这一页没有排出来</h1>
          <p>{this.state.error}</p>
        </section>
      );
    }
    return this.props.children;
  }
}
