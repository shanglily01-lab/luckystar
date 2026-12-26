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

export function VisitorWash({ visitor, onDone, onCancel }: { visitor: VisitorLook; onDone: () => void; onCancel: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const label = useRef<HTMLSpanElement>(null);
  function progress(t: number) {
    const text = t < 1.97 ? '掬水润手' : t < 4.25 ? '两掌相搓' : t < 8.28 ? '轻揉手背' : t < 10.1 ? '流水涤净' : '净手礼成';
    if (label.current && label.current.textContent !== text) label.current.textContent = text;
  }
  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [mode, setMode] = useState<'live' | 'video' | 'still'>(() =>
    (navigator.hardwareConcurrency <= 4 || matchMedia('(pointer: coarse)').matches) && document.createElement('video').canPlayType('video/mp4') ? 'video' : 'live');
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
      const video=dialog.current!.querySelector('video')!;
      function watchdog(){
        clearTimeout(timer);
        if(!document.hidden)timer=window.setTimeout(()=>setMode('still'),12000);
      }
      video.addEventListener('timeupdate',watchdog,{signal});
      document.addEventListener('visibilitychange',()=>{
        if(document.hidden)video.pause();
        else void video.play().catch(()=>setMode('still'));
        watchdog();
      },{signal});
      watchdog();
    } else {
      const target = canvas.current!;
      target.addEventListener('webglcontextlost', fallback, { signal });
      timer = window.setTimeout(fallback, 12000);
      import('./washScene').then(async ({ startWash }) => {
        if (signal.aborted) return;
        await startWash(target, visitor, signal, onDone, progress);
        if (!signal.aborted) window.clearTimeout(timer);
      }).catch(fallback);
    }
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [visitor, onDone, mode]);

  return (
    <dialog className="wash-play" ref={dialog} aria-label="净手" onCancel={onCancel}>
      {mode === 'still' ? <img className="wash-still" src="/temple/wash-hands-basin.png" alt="" />
        : mode === 'video' ? <video src="/temple/wash/rinse.mp4?v=3" onTimeUpdate={e => progress(e.currentTarget.currentTime)} muted playsInline autoPlay
          onEnded={onDone} onError={() => setMode('still')} />
        : <canvas ref={canvas} />}
      <span ref={label} role="status">掬水润手</span>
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
