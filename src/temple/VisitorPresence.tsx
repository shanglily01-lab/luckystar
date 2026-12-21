import type { VisitorLook } from './visitor';

export function VisitorNeedProfile({
  loggedIn,
  onFill,
}: {
  loggedIn: boolean;
  onFill: () => void;
}) {
  return (
    <div className="visitor-pick" role="dialog" aria-labelledby="visitor-pick-title">
      <p className="eyebrow">入寺身份</p>
      <h2 id="visitor-pick-title">{loggedIn ? '先点右上角头像登记资料' : '先登录或注册'}</h2>
      <p className="hint">
        {loggedIn
          ? '在头像设置里填写姓名、出生年月日和性别。系统会生成八字，并按年龄设定头像。'
          : '登录后，右上角会换成你的头像。点头像可以设置资料、生成八字。'}
      </p>
      <div className="actions">
        <button className="primary" type="button" onClick={onFill}>
          {loggedIn ? '去设置' : '去登录或注册'}
        </button>
      </div>
    </div>
  );
}

export function VisitorBar({
  visitor,
  callName,
}: {
  visitor: VisitorLook;
  callName: string;
}) {
  return (
    <div className="visitor-bar">
      <img src={visitor.portrait} alt="" />
      <div>
        <strong>{callName}</strong>
        <span>{visitor.label}</span>
      </div>
    </div>
  );
}

export function VisitorWash({ visitor }: { visitor: VisitorLook }) {
  return (
    <div className="visitor-pov wash" aria-hidden="true">
      <img src={visitor.wash} alt="" />
      <span>你的双手正在净手</span>
    </div>
  );
}

export function VisitorIncense({ visitor, kind, lit = true }: { visitor: VisitorLook; kind: string; lit?: boolean }) {
  return (
    <div className={lit ? 'visitor-pov incense is-lit' : 'visitor-pov incense'}>
      <img src={visitor.incense} alt="" />
      <span>{lit ? `你双手举着点燃的三支${kind}，齐眉` : `你双手拿着三支${kind}，还没有点燃`}</span>
    </div>
  );
}
