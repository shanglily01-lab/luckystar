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

export function VisitorWash({ visitor, onDone }: { visitor: VisitorLook; onDone: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [mode, setMode] = useState<'live' | 'video' | 'still'>('live');
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    let timer: number;
    function fallback() {
      if (signal.aborted) return;
      controller.abort();
      window.clearTimeout(timer);
      setMode('video');
    }
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || mode === 'still') {
      setMode('still');
      timer = window.setTimeout(onDone, 1800);
    } else if (mode === 'video') {
      timer = window.setTimeout(onDone, 12000);
    } else {
      const target = canvas.current!;
      target.addEventListener('webglcontextlost', fallback, { signal });
      timer = window.setTimeout(fallback, 12000);
      import('./washScene').then(async ({ startWash }) => {
        if (signal.aborted) return;
        await startWash(target, visitor, signal, onDone);
        if (!signal.aborted) window.clearTimeout(timer);
      }).catch(fallback);
    }
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [visitor, onDone, mode]);

  return (
    <div className="wash-play" role="status">
      {mode === 'still' ? <img className="wash-still" src="/temple/wash-hands-basin.png" alt="" />
        : mode === 'video' ? <video src="/temple/wash/rinse.mp4" muted playsInline autoPlay
          onEnded={onDone} onError={() => setMode('still')} />
        : <canvas ref={canvas} />}
      <span>正在净手…</span>
    </div>
  );
}

export function VisitorIncense({ visitor, kind, lit = true }: { visitor: VisitorLook; kind: string; lit?: boolean }) {
  return (
    <div className={lit ? 'visitor-pov incense is-lit' : 'visitor-pov incense'}>
      <HandImage src={visitor.incense} />
      <span>{lit ? `你双手举着点燃的三支${kind}，齐眉` : `你双手拿着三支${kind}，还没有点燃`}</span>
    </div>
  );
}
