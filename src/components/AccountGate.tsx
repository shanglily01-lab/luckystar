import {useTranslate} from '../language';
import type { ReactNode } from 'react';
import { useAuth, type AccountUser, type Session } from '../auth';

export function AccountGate({
  onLogin,
  children,
}: {
  onLogin: () => void;
  children: (session: Session & { user: AccountUser }) => ReactNode;
}) {
  const tr = useTranslate();
  const { session, ready, offline } = useAuth();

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
        <h1>账户服务暂不可用</h1>
      </section>
    );
  }
  if (!session.user) {
    return (
      <section className="sheet narrow">
        <h1>尚未登录</h1>
        <button className="primary" type="button" onClick={onLogin}>
          {tr('登录或注册')}
        </button>
      </section>
    );
  }
  return children({ ...session, user: session.user });
}
