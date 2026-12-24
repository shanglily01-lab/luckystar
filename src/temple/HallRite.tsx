import { useEffect, useRef, useState } from 'react';
import type { Hall } from './catalog';
import type { VisitorLook } from './visitor';
import type { createProstration } from './prostration';
import { sceneImage } from './images';
import { PrayerField } from './Rite';
import './hallRite.css';

const BOW_MS = 4600;
const GAP_MS = 5000;
type Phase = 'prepare' | 'bow' | 'rest';
type Renderer = Awaited<ReturnType<typeof createProstration>>;

export function HallRite({ hall, visitor, seat, photo, onCancel, onDone }: {
  hall: Hall;
  visitor: VisitorLook | null;
  seat: 'left'|'right';
  photo: string;
  onCancel: () => void;
  onDone: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const backdrop = useRef<HTMLImageElement>(null);
  const renderer = useRef<Renderer>(undefined);
  const [ready, setReady] = useState(false);
  const [prayer, setPrayer] = useState(hall.prayer);
  const [phase, setPhase] = useState<Phase>('prepare');
  const [round, setRound] = useState(1);
  const [seconds, setSeconds] = useState(5);
  const done = useRef(onDone);
  useEffect(()=>{done.current=onDone},[onDone]);

  useEffect(()=>{
    const el=dialog.current!;
    el.showModal();
    const surface=canvas.current!;
    const image=backdrop.current!;
    const abort=new AbortController();
    const observer=new ResizeObserver(()=>{
      renderer.current?.resize();
      renderer.current?.render(0,!!el.closest('[data-night=true]'));
    });
    observer.observe(surface);
    const fallback=()=>{
      if (abort.signal.aborted) return;
      renderer.current=undefined;
      el.classList.add('simple-bow');
      setReady(true);
    };
    surface.addEventListener('webglcontextlost',fallback,{signal:abort.signal});
    const limit=window.setTimeout(fallback,6500);
    import('./prostration').then(m=>m.createProstration(surface,image,visitor,seat,abort.signal))
      .then(engine=>{
        if(!engine || abort.signal.aborted || el.classList.contains('simple-bow')) return;
        window.clearTimeout(limit);
        renderer.current=engine;
        engine.render(0,!!el.closest('[data-night=true]'));
        setReady(true);
      }).catch(fallback);
    return ()=>{
      window.clearTimeout(limit);
      observer.disconnect();
      abort.abort();
      renderer.current=undefined;
      el.close();
    };
  },[seat,visitor]);

  useEffect(()=>{
    if(phase==='prepare') return;
    const el=dialog.current!;
    const night=!!el.closest('[data-night=true]');
    const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    let frame=0, timer=0, elapsed=0, start=performance.now();
    const cancel=()=>{cancelAnimationFrame(frame);window.clearTimeout(timer)};
    function advance() {
      const ms=elapsed+performance.now()-start;
      if(phase==='rest') {
        if(ms>=GAP_MS) {
          setRound(round+1);
          setPhase('bow');
          return;
        }
        setSeconds(Math.ceil((GAP_MS-ms)/1000));
        timer=window.setTimeout(advance,1000-ms%1000);
        return;
      }
      const progress=Math.min(1,ms/BOW_MS);
      renderer.current?.render(progress,night,reduced);
      if(!renderer.current) {
        const dip=Math.sin(Math.PI*progress)**2;
        el.style.setProperty('--dip',String(reduced?dip*.09:dip));
      }
      if(progress<1) {
        frame=requestAnimationFrame(advance);
      } else if(round===3) {
        done.current();
      } else {
        setSeconds(GAP_MS/1000);
        setPhase('rest');
      }
    }
    const visibility=()=>{
      if(document.hidden) {
        cancel();
        elapsed+=performance.now()-start;
      } else {
        start=performance.now();
        advance();
      }
    };
    advance();
    document.addEventListener('visibilitychange',visibility);
    return ()=>{cancel();document.removeEventListener('visibilitychange',visibility)};
  },[phase,round]);

  return <dialog className="hall-rite" ref={dialog} aria-label="礼拜祈愿" onCancel={onCancel} data-phase={phase}>
    <div className="bow-view">
      <img ref={backdrop} {...sceneImage(photo)} className="inside" alt="" />
      <canvas ref={canvas} aria-hidden="true" />
      <div className="bow-fallback" aria-hidden="true" />
      <header><span>{hall.name} · {seat==='left'?'左':'右'}侧拜垫</span>
        <button type="button" onClick={onCancel} aria-label="退出礼拜">×</button>
      </header>
    </div>
    {phase==='prepare' ? <section className="bow-prepare">
      <h2>{hall.focus}</h2>
      <PrayerField hallId={hall.id} label="礼拜词" hint="双手合十，至心三礼，每拜间隔五秒，礼毕自动返回。" prayer={prayer} onChange={setPrayer}/>
      <button type="button" className="rite-act" disabled={!ready} onClick={()=>setPhase('bow')}>{ready?'开始礼拜':'正在准备拜垫…'}</button>
    </section> : <section className="bow-caption">
      <div role="status">{phase==='bow' ? '第'+['一','二','三'][round-1]+'拜 · 至心顶礼' : '合掌静心 · '+seconds+' 秒后行第'+(round===1?'二':'三')+'拜'}</div>
      <p>{prayer.trim() || '一心默祷'}</p>
    </section>}
  </dialog>;
}
