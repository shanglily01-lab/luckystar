import { useState } from 'react';
import { useAuth } from '../auth';
import { AccountGate } from '../components/AccountGate';

export function CheckinView({ onLogin }: { onLogin: () => void }) {
  const { checkin } = useAuth();
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function copy(text: string, setNote: (value: string) => void) {
    try {
      await navigator.clipboard.writeText(text);
      setNote('已复制');
    } catch {
      setNote(text);
    }
  }

  return (
    <AccountGate onLogin={onLogin}>
      {(account) => {
        const link = `${window.location.origin}${window.location.pathname}?invite=${account.user.inviteCode}`;

        async function sign() {
          setBusy(true);
          setError('');
          setMessage('');
          try {
            await checkin();
            setMessage(`签到成功，+${account.rewards.checkin} 金币`);
          } catch (reason) {
            setError(reason instanceof Error ? reason.message : '签到失败');
          } finally {
            setBusy(false);
          }
        }

        return (
          <section className="sheet">
            <div className="view-head">
              <div>
                <p className="eyebrow">香客簿</p>
                <h1>签到</h1>
                <p className="lead">每日签到可领 {account.rewards.checkin} 金币，北京时间零点更新。</p>
              </div>
              <div className="score-orb">
                <b>{account.balance}</b>
                <small>金币</small>
              </div>
            </div>
            <div className="actions">
              <button className="primary" type="button" disabled={busy || account.checkedInToday} onClick={sign}>
                {account.checkedInToday ? '今日已签到' : `签到 +${account.rewards.checkin}`}
              </button>
            </div>
            {message ? <p className="hint">{message}</p> : null}
            {error ? <p className="error">{error}</p> : null}

            <h2>邀友同参</h2>
            <p className="lead">
              亲友凭邀请码注册并激活后，您可获 {account.rewards.inviter} 金币，对方获得注册奖励 {account.rewards.register} 金币。
            </p>
            <div className="invite-box">
              <strong>{account.user.inviteCode}</strong>
              <button className="ghost" type="button" onClick={() => copy(account.user.inviteCode, setMessage)}>
                复制邀请码
              </button>
              <button className="ghost" type="button" onClick={() => copy(link, setMessage)}>
                复制邀请链接
              </button>
            </div>
            {account.invited.length ? (
              <ul className="ledger">
                {account.invited.map((person) => (
                  <li key={person.username + person.at}>
                    <span>{person.username}</span>
                    <small>{person.at.slice(0, 10)} 注册 · {person.reward?'已到账 '+person.reward+' 金币':'待核对'}</small>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="hint">暂无邀约记录。</p>
            )}

            <h2>金币记录</h2>
            <ul className="ledger">
              {account.ledger.map((entry) => (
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
      }}
    </AccountGate>
  );
}
