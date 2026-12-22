import { AccountGate } from '../components/AccountGate';
import { loadBook } from '../temple/records';

export function BagView({
  onLogin,
  onTemple,
}: {
  onLogin: () => void;
  onTemple: () => void;
}) {
  const figures = loadBook().figures;

  return (
    <AccountGate onLogin={onLogin}>
      {(account) => {
        const owned = account.bag.filter((item) => item.count > 0);
        return (
          <section className="sheet">
            <p className="eyebrow">香客簿</p>
            <h1>背包</h1>
            <p className="lead">这里只放已经兑换的供养道具。要再换香、供品或佛像，回到寺里去客堂。</p>
            {owned.length ? (
              <ul className="bag-list">
                {owned.map((item) => (
                  <li key={item.id}>
                    <span>{item.name}</span>
                    <b>{item.count}</b>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="hint">背包是空的。</p>
            )}
            <h2>佛龛</h2>
            {figures.length ? (
              <ul className="bag-list">
                {figures.map((name) => (
                  <li key={name}>
                    <span>{name}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="hint">还没有请入佛龛的小佛像。</p>
            )}
            <div className="actions">
              <button className="primary" type="button" onClick={onTemple}>
                返回栖云寺
              </button>
            </div>
          </section>
        );
      }}
    </AccountGate>
  );
}
