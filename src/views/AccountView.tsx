import { useState } from 'react';
import { useAuth } from '../auth';
import { AccountGate } from '../components/AccountGate';
import { ProfileForm } from '../components/ProfileForm';
import { PrivacyNote } from '../components/PrivacyNote';
import { visitorFromProfile } from '../temple/visitor';
import type { Profile, ViewId } from '../types';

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
  const look = visitorFromProfile(profile);

  return (
    <AccountGate onLogin={onLogin}>
      {(account) => {
        if (!profile) {
          return (
            <section className="sheet">
              <p className="eyebrow">注册完成</p>
              <h1>填写基础信息</h1>
              <p className="lead">请填写姓名、出生年月日和性别。阳历、农历都可以填。保存后会生成八字，并按年龄设定头像，然后就可以入寺。</p>
              {account.user.email ? <p className="hint">{account.user.username} · {account.user.email}</p> : null}
              <PrivacyNote />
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
                <small>{bagCount ? `现有 ${bagCount} 件供养道具` : '查看已兑换的香、供品和佛像'}</small>
              </button>
              <button type="button" onClick={() => onOpen('checkin')}>
                <strong>签到</strong>
                <small>{account.checkedInToday ? '今日已签到' : `今日可领 ${account.rewards.checkin} 金币`} · 邀请与金币记录</small>
              </button>
            </div>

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
