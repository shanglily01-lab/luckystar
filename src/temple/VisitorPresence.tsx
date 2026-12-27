import './wash.css';
import { useEffect, useRef, useState } from 'react';
import { HandImage } from './images';
import type { VisitorLook } from './visitor';

export function VisitorNeedProfile({
  loggedIn,
  onFill,
}: {
  loggedIn: boolean;
  onFill: () => void;
}) {
  return (
    <div className={loggedIn ? "visitor-pick" : "visitor-pick is-guest"} role="dialog" aria-labelledby="visitor-pick-title">
      <p className="eyebrow">入寺参礼</p>
      <h2 id="visitor-pick-title">{loggedIn ? '请填写香客资料' : '请登录或注册'}</h2>
      <p className="hint">
        {loggedIn
          ? '填写姓名、出生年月日和性别。系统会生成八字，并按年龄设定头像。'
          : '请于右上方登录或注册。账户激活后，请在香客簿登记姓名、生辰与性别。'}
      </p>
      <div className="actions">
        <button className="primary" type="button" onClick={onFill}>
          {loggedIn ? '填写香客簿' : '登录或注册'}
        </button>
      </div>
    </div>
  );
}

const washPoster = '/temple/wash/rinse.webp?v=5';

export function VisitorWash({ onDone, onCancel }: { onDone: () => void; onCancel: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [still, setStill] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches);

  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    // Cap the wait even when the browser blocks autoplay or the connection stalls.
    const timer = window.setTimeout(onDone, still ? 1000 : 1250);
    return () => {
      window.clearTimeout(timer);
      element.close();
    };
  }, [onDone, still]);

  return (
    <dialog className="wash-play" ref={dialog} aria-label="净手" onCancel={onCancel}>
      {still ? <img className="wash-still" src={washPoster} alt="" />
        : <video src="/temple/wash/rinse.mp4?v=5" poster={washPoster} muted playsInline autoPlay
            onEnded={onDone} onError={() => setStill(true)} />}
    </dialog>
  );
}

export function VisitorIncense({ visitor, kind, lit = true }: { visitor: VisitorLook; kind: string; lit?: boolean }) {
  return (
    <div className={lit ? 'visitor-pov incense is-lit' : 'visitor-pov incense'}>
      <HandImage src={visitor.incense} />
      <span>{lit ? `双手恭举三支${kind}，齐眉` : `双手恭持三支${kind}，待燃`}</span>
    </div>
  );
}
