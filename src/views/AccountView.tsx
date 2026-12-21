import { useMemo, useState } from 'react';
import { useAuth } from '../auth';
import { ProfileForm } from '../components/ProfileForm';
import { buildBazi } from '../lib/bazi';
import { lunarText, solarText } from '../lib/calendar';
import { pad } from '../lib/time';
import { visitorFromProfile } from '../temple/visitor';
import type { Profile } from '../types';

export function AccountView({
  profile,
  cityName,
  onLogin,
  onSave,
}: {
  profile: Profile | null;
  cityName: string;
  onLogin: () => void;
  onSave: (profile: Profile) => void;
}) {
  const { session, ready, offline, checkin, logout } = useAuth();
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const look = visitorFromProfile(profile);
  const chart = useMemo(() => (profile ? buildBazi(profile) : null), [profile]);

  if (!ready) {
    return (
      <section className="sheet narrow">
        <p className="lead">正在读取账户…</p>
      </section>
    );
  }
  if (offline || !session) {
    return (
      <section className="sheet narrow">
        <h1>账户服务没连上</h1>
      </section>
    );
  }
  if (!session.user) {
    return (
      <section className="sheet narrow">
        <h1>还没有登录</h1>
        <button className="primary" type="button" onClick={onLogin}>
          去登录或注册
        </button>
      </section>
    );
  }

  const link = `${window.location.origin}${window.location.pathname}?invite=${session.user.inviteCode}`;

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setMessage('已复制');
    } catch {
      setMessage(text);
    }
  }

  async function sign() {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await checkin();
      setMessage(`签到成功，+${session?.rewards.checkin ?? 8} 金币`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : '签到失败');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="sheet">
      <div className="view-head">
        <div className="account-hero">
          {look ? <img src={look.portrait} alt="" /> : <span className="avatar-fallback">{session.user.username.slice(0, 1)}</span>}
          <div>
            <p className="eyebrow">我的设置</p>
            <h1>{profile?.name || session.user.username}</h1>
            {session.user.email ? <p className="hint">{session.user.email}</p> : null}
            {look ? <p className="hint">{look.label}</p> : <p className="hint">先登记姓名、生辰和性别，系统会生成八字并设定头像。</p>}
          </div>
        </div>
        <div className="score-orb">
          <b>{session.balance}</b>
          <small>金币</small>
        </div>
      </div>
      <div className="actions">
        <button className="primary" type="button" disabled={busy || session.checkedInToday} onClick={sign}>
          {session.checkedInToday ? '今日已签到' : `签到 +${session.rewards.checkin}`}
        </button>
        <button
          className="ghost"
          type="button"
          onClick={async () => {
            await logout();
            setMessage('已退出');
          }}
        >
          退出登录
        </button>
      </div>
      {message ? <p className="hint">{message}</p> : null}
      {error ? <p className="error">{error}</p> : null}

      <h2>头像与生辰</h2>
      {profile ? (
        <p className="who">
          {profile.name} · {profile.gender === 'male' ? '男' : '女'} · {solarText(profile.year, profile.month, profile.day)} · {lunarText(profile.year, profile.month, profile.day)} · {pad(profile.hour)}:{pad(profile.minute)} · {cityName}
        </p>
      ) : (
        <p className="lead">填写姓名、出生年月日和性别。阳历、农历都可以填，系统会自动换算，生成八字，并按年龄设定头像。</p>
      )}
      <ProfileForm
        initial={profile}
        title={profile ? '修改资料' : '登记资料'}
        submitLabel={profile ? '保存并生成八字' : '保存、生成八字并设定头像'}
        onSubmit={onSave}
      />

      {chart ? (
        <div className="bazi-board">
          <h2>八字</h2>
          <p className="hint">农历{chart.lunarText} · 属{chart.zodiac} · 真太阳时 {chart.clockLabel}</p>
          <div className="pillars">
            {chart.pillars.map((pillar) => (
              <article key={pillar.label}>
                <span>{pillar.label}</span>
                <strong>{pillar.ganZhi[0]}</strong>
                <strong>{pillar.ganZhi[1]}</strong>
                <small>{pillar.naYin}</small>
              </article>
            ))}
          </div>
        </div>
      ) : null}

      <h2>邀请</h2>
      <p className="lead">
        朋友用你的邀请码注册并激活后，你得 {session.rewards.inviter} 金币，对方额外得 {session.rewards.invitee} 金币。
      </p>
      <div className="invite-box">
        <strong>{session.user.inviteCode}</strong>
        <button className="ghost" type="button" onClick={() => copy(session.user!.inviteCode)}>
          复制邀请码
        </button>
        <button className="ghost" type="button" onClick={() => copy(link)}>
          复制邀请链接
        </button>
      </div>
      {session.invited.length ? (
        <ul className="ledger">
          {session.invited.map((person) => (
            <li key={person.username + person.at}>
              <span>{person.username}</span>
              <small>{person.at.slice(0, 10)} 注册</small>
            </li>
          ))}
        </ul>
      ) : (
        <p className="hint">还没有人使用你的邀请码。</p>
      )}

      <h2>金币记录</h2>
      <ul className="ledger">
        {session.ledger.map((entry) => (
          <li key={entry.at + entry.reason}>
            <span>{entry.reason}</span>
            <b className={entry.delta > 0 ? 'plus' : 'minus'}>
              {entry.delta > 0 ? `+${entry.delta}` : entry.delta}
            </b>
          </li>
        ))}
      </ul>
    </section>
  );
}
