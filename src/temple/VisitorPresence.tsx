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
      <h2 id="visitor-pick-title">{loggedIn ? '先填写基础信息' : '先登录或注册'}</h2>
      <p className="hint">
        {loggedIn
          ? '填写姓名、出生年月日和性别。系统会生成八字，并按年龄设定头像。'
          : '右上角可以直接登录或注册。注册并激活后，需要填写姓名、生辰和性别。'}
      </p>
      <div className="actions">
        <button className="primary" type="button" onClick={onFill}>
          {loggedIn ? '去填写' : '去登录或注册'}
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

const WASH_FROM_TOP = new Set(['man-child', 'man-young', 'woman-elder', 'woman-teen']);

export function VisitorWash({ visitor }: { visitor: VisitorLook }) {
  const fromTop = WASH_FROM_TOP.has(visitor.id);
  return (
    <div className={fromTop ? 'wash-play wash-from-top' : 'wash-play'} aria-hidden="true">
      <img className="wash-close-bg" src="/temple/wash-basin.jpg?v=2" alt="" />
      <span className="wash-close-shade" />
      <span className="wash-basin-water">
        <i className="wash-ripple r1" />
        <i className="wash-ripple r2" />
        <i className="wash-ripple r3" />
        <i className="wash-ripple r4" />
      </span>
      <div className="wash-hands-stage">
        <div className="wash-hands-orient">
          <img className="wash-hand" src={visitor.wash} alt="" />
          <span className="wash-wet-sheen" />
        </div>
      </div>
      <span className="wash-submerge" />
      <span className="wash-water-film" />
      <i className="wash-splash s1" />
      <i className="wash-splash s2" />
      <i className="wash-splash s3" />
      <i className="wash-splash s4" />
      <i className="wash-drip d1" />
      <i className="wash-drip d2" />
      <i className="wash-drip d3" />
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
