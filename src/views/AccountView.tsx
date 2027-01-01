import {useTranslate} from '../language';
import { FeedbackBox } from './Feedback';
import { lazy, useState } from 'react';
import { useAuth, useDailyCheckin } from '../auth';
import { AccountGate } from '../components/AccountGate';
import { visitorFromProfile } from '../temple/visitor';
import type { Profile, ViewId } from '../types';

// Keep calendar and city data out of the home page and the avatar menu.
const Journal = lazy(()=>import('./Journal'));

export function AccountView({
  profile,
  onLogin,
  onOpen,
}: {
  profile: Profile | null;
  onLogin: () => void;
  onOpen: (view: ViewId) => void;
}) {
  const tr = useTranslate();
  const { logout } = useAuth();
  const [message, setMessage] = useState('');
  const [signNote,setSignNote]=useState('');
  const daily=useDailyCheckin(setSignNote);
  const look = visitorFromProfile(profile);

  return (
    <AccountGate onLogin={onLogin}>
      {(account) => {
        const bagCount = account.bag.reduce((sum, item) => sum + item.count, 0);

        return (
          <section className="sheet">
            <div className="view-head">
              <div className="account-hero">
                {look ? <img src={look.portrait} alt="" /> : <span className="avatar-fallback">{account.user.username.slice(0, 1)}</span>}
                <div>
                  <p className="eyebrow">{tr('香客簿')}</p>
                  <h1>{profile?.name || account.user.username}</h1>
                  {account.user.email ? <p className="hint">{account.user.email}</p> : null}
                  {look ? <p className="hint">{look.label}</p> : null}
                </div>
              </div>
              <div className="score-orb">
                <b>{account.balance}</b>
                <small>{tr('金币')}</small>
              </div>
            </div>

            <div className="account-menu">
              <button type="button" onClick={() => onOpen('profile')}>
                <strong>{tr('生辰八字')}</strong>
                <small>{tr(profile ? '修改资料，查看八字' : '选填，登记后生成八字与头像')}</small>
              </button>
              <button type="button" onClick={() => onOpen('bag')}>
                <strong>{tr('背包')}</strong>
                <small>{tr(bagCount ? `现有 ${bagCount} 件随身物品` : '查看所请香品、供具与佛像')}</small>
              </button>
              <button type="button" onClick={daily.sign} disabled={daily.disabled}>
                <strong>{tr(daily.label)}</strong>
                {signNote && <small role="status">{signNote}</small>}
              </button>
              <button type="button" onClick={() => onOpen('checkin')}>
                <strong>{tr('邀请与金币记录')}</strong>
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
                {tr('退出登录')}
              </button>
              {message ? <p className="hint">{message}</p> : null}
            </div>
          </section>
        );
      }}
    </AccountGate>
  );
}
