import { FeedbackBox } from './Feedback';
import { lazy, useState } from 'react';
import { useAuth, useDailyCheckin } from '../auth';
import { AccountGate } from '../components/AccountGate';
import { PrivacyNote } from '../components/PrivacyNote';
import { visitorFromProfile } from '../temple/visitor';
import type { Profile, ViewId } from '../types';

// Keep calendar and city data out of the home page and the avatar menu.
const Journal = lazy(()=>import('./Journal'));
const ProfileForm = lazy(() => import('../components/ProfileForm').then(m => ({ default: m.ProfileForm })));

export function AccountView({
  profile,
  onLogin,
  onSave,
  onOpen,
}: {
  profile: Profile | null;
  onLogin: () => void;
  onSave: (profile: Profile) => void;
  onOpen: (view: ViewId) => void;
}) {
  const { logout } = useAuth();
  const [message, setMessage] = useState('');
  const [signNote,setSignNote]=useState('');
  const daily=useDailyCheckin(setSignNote);
  const look = visitorFromProfile(profile);

  return (
    <AccountGate onLogin={onLogin}>
      {(account) => {
        if (!profile) {
          return (
            <section className="sheet">
              <p className="eyebrow">注册完成</p>
              <h1>香客登记</h1>
              <p className="lead">请于香客簿登记姓名、生辰与性别，可选公历或农历。保存后生成八字与头像，即可入寺参礼。</p>
              {account.user.email ? <p className="hint">{account.user.username} · {account.user.email}</p> : null}
              <details className="account-privacy">
                <summary>查看保密方案</summary>
                <PrivacyNote compact />
              </details>
              <FeedbackBox key={account.user.id} userId={account.user.id} />
              <Journal account={account} profile={profile} />
              <ProfileForm
                initial={null}
                title="基础信息"
                submitLabel="保存并入寺"
                onSubmit={onSave}
              />
              <div className="account-exit">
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
            </section>
          );
        }

        const bagCount = account.bag.reduce((sum, item) => sum + item.count, 0);

        return (
          <section className="sheet">
            <div className="view-head">
              <div className="account-hero">
                {look ? <img src={look.portrait} alt="" /> : <span className="avatar-fallback">{account.user.username.slice(0, 1)}</span>}
                <div>
                  <p className="eyebrow">香客簿</p>
                  <h1>{profile.name || account.user.username}</h1>
                  {account.user.email ? <p className="hint">{account.user.email}</p> : null}
                  {look ? <p className="hint">{look.label}</p> : null}
                </div>
              </div>
              <div className="score-orb">
                <b>{account.balance}</b>
                <small>金币</small>
              </div>
            </div>

            <div className="account-menu">
              <button type="button" onClick={() => onOpen('profile')}>
                <strong>生辰八字</strong>
                <small>录入或修改姓名、生辰和性别，查看八字</small>
              </button>
              <button type="button" onClick={() => onOpen('bag')}>
                <strong>背包</strong>
                <small>{bagCount ? `现有 ${bagCount} 件随身物品` : '查看所请香品、供具与佛像'}</small>
              </button>
              <button type="button" onClick={daily.sign} disabled={daily.disabled}>
                <strong>{daily.label}</strong>
                {signNote && <small role="status">{signNote}</small>}
              </button>
              <button type="button" onClick={() => onOpen('checkin')}>
                <strong>邀请与金币记录</strong>
              </button>
            </div>

            <FeedbackBox key={account.user.id} userId={account.user.id} />
            <Journal account={account} profile={profile} />
            <div className="account-exit">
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
              {message ? <p className="hint">{message}</p> : null}
            </div>
          </section>
        );
      }}
    </AccountGate>
  );
}
