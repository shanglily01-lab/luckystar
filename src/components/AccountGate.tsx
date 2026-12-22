import type { ReactNode } from 'react';
import { useAuth, type AccountUser, type Session } from '../auth';

export function AccountGate({
  onLogin,
  children,
}: {
  onLogin: () => void;
  children: (session: Session & { user: AccountUser }) => ReactNode;
}) {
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
  return children({ ...session, user: session.user });
}
