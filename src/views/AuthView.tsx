import {useTranslate} from '../language';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useAuth, type PendingMail } from '../auth';
import './authView.css';
import { PrivacyNote } from '../components/PrivacyNote';

export function AuthView({
  initialMode,
  inviteCode,
  onInviteCode,
  onDone,
}: {
  initialMode: 'login' | 'register';
  inviteCode: string;
  onInviteCode: (value: string) => void;
  onDone: () => void;
}) {
  const tr = useTranslate();
  const { session, register, login, resend, verify } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [agreed, setAgreed] = useState(false);
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<PendingMail | null>(null);
  const [showResend, setShowResend] = useState(false);
  const privacy = useRef<HTMLDialogElement>(null);
  const [visible, setVisible] = useState(false);
  const rewards = session?.rewards;
  const registering = mode === 'register';

  function switchMode(next: 'login' | 'register') {
    setMode(next);
    setVisible(false);
    setError('');
    setShowResend(false);
    setPending(null);
    setCode('');
  }

  useEffect(() => {
    switchMode(initialMode);
  }, [initialMode]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      if (mode === 'register') {
        if (!agreed) {
          setError('请先阅读并同意保密方案。');
          setBusy(false);
          return;
        }
        setPending(await register({ username, password, email, inviteCode }));
      } else {
        await login({ username, password });
        onDone();
      }
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : '没有完成';
      setError(message);
      if (message.includes('还没激活')) setShowResend(true);
    } finally {
      setBusy(false);
    }
  }

  async function sendAgain(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      setPending(await resend(email));
      setMode('register');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : '邮件发送失败');
    } finally {
      setBusy(false);
    }
  }

  async function confirmCode(event: FormEvent) {
    event.preventDefault();
    if (!pending) return;
    setBusy(true);
    setError('');
    try {
      await verify({ email: pending.email, code });
      onDone();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : '验证未完成');
    } finally {
      setBusy(false);
    }
  }

  if (pending) {
    return (
      <section className="auth-card verify-card">
        <h1>{tr('输入验证码')}</h1>
        {pending.mailed ? (
          <p className="lead">
            验证码已发送至 {pending.email}，请在 24 小时内完成激活。
          </p>
        ) : (
          <p className="lead">
            验证码未能送达 {pending.email}。{pending.mailError || '邮件服务尚未配置，请联系管理员。'}
            {pending.code ? ` 这次的验证码是 ${pending.code}。` : ''}
          </p>
        )}
        <form className="form" onSubmit={confirmCode}>
          <label>
            {tr('验证码')}
            <input
              required disabled={busy} maxLength={6} pattern="[0-9]{6}" inputMode="numeric"
              autoComplete="one-time-code"
              value={code}
              placeholder={tr('6 位数字')}
              onChange={(event) => setCode(event.target.value)}
            />
          </label>
          {error ? <p role="alert" className="error">{error}</p> : null}
          <button className="primary" type="submit" disabled={busy}>
            {tr(busy ? '提交中…' : '确认激活')}
          </button>
        </form>
        <div className="auth-links">
          <button
            className="auth-link"
            type="button"
            disabled={busy}
            onClick={() => {
              setBusy(true);
              setError('');
              resend(pending.email)
                .then((next) => {
                  setPending(next);
                  setCode('');
                })
                .catch((reason) => setError(reason instanceof Error ? reason.message : '邮件发送失败'))
                .finally(() => setBusy(false));
            }}
          >
            {tr('再发一次')}
          </button>
          <button
            className="auth-link"
            type="button"
            disabled={busy}
            onClick={() => {
              switchMode('login');
            }}
          >
            {tr('去登录')}
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="auth-card">
      <div className="auth-modes" role="group" aria-label={tr('账户操作')}>
        <button type="button" aria-pressed={!registering} disabled={busy} onClick={()=>switchMode('login')}>{tr('登录')}</button>
        <button type="button" aria-pressed={registering} disabled={busy} onClick={()=>switchMode('register')}>{tr('注册')}</button>
      </div>
      {registering && rewards && <p className="auth-gift">
        {tr('激活赠')} <strong>{rewards.register} {tr('金币')}</strong>{tr('，清香、清水、纸钱各三份')}
      </p>}
      <form className="form" onSubmit={submit}>
        <label>{tr('用户名')}
          <input name="username" required autoComplete="username" autoCapitalize="none" spellCheck={false}
            placeholder={tr(registering?'请设置用户名':'请输入用户名')} value={username} onChange={e=>setUsername(e.target.value)} />
        </label>
        {registering && <label>{tr('邮箱')}
          <input type="email" required name="email" autoComplete="email" value={email}
            placeholder={tr('用于接收激活验证码')} onChange={e=>setEmail(e.target.value)} />
        </label>}
        <div className="auth-password">
          <label htmlFor="account-password">{tr('密码')}</label>
          <input id="account-password" type={visible?'text':'password'} name="password" required={registering}
            placeholder={tr(registering?'请设置密码':'请输入密码')} value={password} maxLength={64}
            autoComplete={registering?'new-password':'current-password'} onChange={e=>setPassword(e.target.value)} />
          <button type="button" onClick={()=>setVisible(!visible)} aria-label={tr(visible?'隐藏密码':'显示密码')}>
            <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
              <path d="M2 12Q12 -3 22 12Q12 27 2 12Z"/><circle cx="12" cy="12" r="3"/>
              {!visible && <path d="M4 4L20 20" />}
            </svg>
          </button>
        </div>
        {registering && <>
          <details className="auth-invite" open={!!inviteCode || undefined}>
            <summary>{tr('邀请码（选填）')}</summary>
            <input aria-label={tr('邀请码')} value={inviteCode} placeholder={tr('填写好友邀请码')} onChange={e=>onInviteCode(e.target.value.toUpperCase())}/>
            {rewards && <small>激活后，邀请人可获 {rewards.inviter} 金币。</small>}
          </details>
          <div className="auth-agreement">
            <label className="check">
              <input type="checkbox" checked={agreed} onChange={e=>setAgreed(e.target.checked)}/>{tr('我已阅读并同意')}
            </label>
            <button type="button" className="auth-link" onClick={()=>privacy.current?.showModal()}>{tr('《保密方案》')}</button>
          </div>
        </>}
        {error && <p className="error" role="alert">{error}</p>}
        <button className="primary" type="submit" disabled={busy}>
          {tr(busy?'提交中…':registering?'注册并发送验证码':'登录')}
        </button>
      </form>
      {!registering && <>
        <div className="auth-links">
          <button className="auth-link" type="button" onClick={()=>privacy.current?.showModal()}>{tr('保密方案')}</button>
          <button className="auth-link" type="button" aria-expanded={showResend}
            onClick={()=>setShowResend(!showResend)}>{tr(showResend?'收起':'没收到验证码？')}</button>
        </div>
        {showResend && <form className="form auth-resend" onSubmit={sendAgain}>
          <label>{tr('注册邮箱')}
            <input type="email" required autoComplete="email" value={email} placeholder={tr('注册时填写的邮箱')} onChange={e=>setEmail(e.target.value)} />
          </label>
          <button className="ghost" type="submit" disabled={busy}>{tr('重新发送验证码')}</button>
        </form>}
      </>}
      <dialog className="auth-privacy" ref={privacy} aria-label={tr('保密方案')}>
        <header><strong>{tr('保密方案')}</strong><button type="button" aria-label={tr('关闭说明')} onClick={()=>privacy.current?.close()}>×</button></header>
        <PrivacyNote compact={!registering} />
      </dialog>
    </section>
  );
}
