import { useEffect, useRef } from 'react';
import { Censer } from './Vessels';
import type { VisitorLook } from './visitor';
import type { Grip, incenseHands } from './incenseHands';
import './incense.css';

export type IncenseStep = 'take' | 'light' | 'lighting' | 'hold' | 'insert' | 'inserting' | 'still' | 'bowing' | 'done';
export const LIGHT_MS = 2750;
export const PLACE_MS = 1350;
export const BOW_MS = 2650;
const positions = [-1, 0, 1];
const ease = (t: number) => .5 - .5 * Math.cos(Math.PI * Math.max(0, Math.min(t,1)));
const mix = (a: number, b: number, p: number) => a + (b-a)*p;

// Coordinates are relative to a square centred on the courtyard, in units of scene height.
function motion(step: IncenseStep, t: number, reduced: boolean) {
  const lighting = step === 'lighting';
  const inserting = step === 'inserting';
  const planted = step === 'done';
  const bow = step === 'bowing' && !reduced ? ease(t/.4) - ease((t-.57)/.43) : 0;
  const tilt = lighting && !reduced ? ease(t/.24) - ease((t-.39)/.19) : 0;
  const shake = lighting && !reduced && t>.58 && t<.85 ? Math.sin((t-.58)/.27 * Math.PI*4) * Math.sin((t-.58)/.27 * Math.PI) : 0;
  const raised = lighting ? ease((t-.8)/.2) : step === 'light' ? 0 : 1;
  const take = step === 'light' && !reduced ? 1-ease(t/.55) : 0;
  // Keep both hands and the entire bundle together through each bow.
  const lift = inserting ? ease(t/.45) : 0;
  const lower = inserting ? ease((t-.45)/.30) : 0;
  const release = inserting ? ease((t-.75)/.25) : 0;
  const angle = -.67*tilt + .11*shake + .055*bow;
  const x = .5 + .018*shake;
  const y = planted ? .712 : .87 - raised*.16 - tilt*.04 + take*.52 + bow*.115 - lift*.13 + lower*.132;
  const spacing = mix(.011, .025, planted ? 1 : lift);
  const sticks = positions.map(side => ({
    x: x + side*spacing, y, angle: angle + side*.025*(planted ? 0 : 1-lift),
  }));
  const grips: Grip[] = [-1,1].map(side => {
    const offset = side === 1 ? .11 : .054;
    return {
      x:x - side*.005 + Math.sin(angle)*offset + side*.23*release,
      y:y - Math.cos(angle)*offset + .56*release,
      angle:angle*.46 + side*.18*release,
    };
  });
  return {sticks, grips};
}

export function IncenseStage({ step, visitor, sandal, spent, onInsert }: {
  step: IncenseStep; visitor: VisitorLook | null; sandal: boolean; spent: boolean; onInsert: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const draw = useRef<Awaited<ReturnType<typeof incenseHands>>>(undefined);
  const showHands = step !== 'take' && step !== 'done';
  const refresh = useRef<() => void>(() => {});
  useEffect(() => {
    if (!showHands) return;
    const canvas = ref.current!.querySelector('canvas')!;
    const controller = new AbortController();
    // Use pre-rendered poses from the same rig if GPU rendering is unavailable.
    function fallback() {
      if (controller.signal.aborted) return;
      canvas.hidden = true;
      const layers = ref.current!.querySelectorAll<HTMLElement>('.grip-fallback');
      draw.current = (grips) => {
        layers.forEach((layer, i) => {
          layer.hidden = false;
          const grip = grips[i];
          layer.style.backgroundImage = 'url(/temple/wash/' + (i ? 'right' : 'left') + '.webp)';
          layer.style.left = (grip.x*100)+'%';
          layer.style.top = grip.y*100+'%';
          layer.style.transform = 'translate(-50%,-50%) rotate('+grip.angle+'rad)';
        });
      };
      refresh.current();
    }
    canvas.addEventListener('webglcontextlost', fallback, {signal:controller.signal});
    import('./incenseHands').then(({incenseHands}) => incenseHands(canvas, visitor, controller.signal))
      .then(render => {
        if (controller.signal.aborted) return;
        draw.current = render;
        refresh.current();
      })
      .catch(fallback);
    return () => { controller.abort(); draw.current = undefined; };
  }, [visitor,showHands]);

  useEffect(() => {
    const el = ref.current!;
    if (step === 'take') return;
    const sticks = el.querySelectorAll<HTMLElement>('.offering-stick');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const start = performance.now();
    let frame = 0;
    let last = '';
    function update(now: number) {
      cancelAnimationFrame(frame);
      const seconds = Math.max(0,(now-start)/1000);
      const ms = step==='lighting' ? LIGHT_MS : step==='inserting' ? PLACE_MS : step==='bowing' ? BOW_MS : 1000;
      const t = seconds * 1000/ms;
      const pose = motion(step,reduced ? 1 : t,reduced);
      pose.sticks.forEach(({x,y,angle},i) => {
        const stick = sticks[i];
        stick.style.left = x*100+'%';
        stick.style.top = y*100+'%';
        stick.style.transform = 'translate(-50%,-100%) rotate('+angle+'rad)';
      });
      const night = !!el.closest('[data-night=true]');
      const key = JSON.stringify([pose.grips,night]);
      if (draw.current && key!==last) {
        draw.current(pose.grips,night,step==='lighting');
        last = key;
      }
      if (showHands && !reduced && t < 1) frame = requestAnimationFrame(update);
    }
    refresh.current = () => update(performance.now());
    update(start);
    const theme = new MutationObserver(refresh.current);
    const app = el.closest('.app');
    if (app) theme.observe(app,{attributes:true,attributeFilter:['data-night']});
    return () => { cancelAnimationFrame(frame); theme.disconnect(); };
  }, [step,showHands]);
  const burner = ['take','insert','inserting','done'].includes(step);
  return (
    <div className={'offering-stage phase-'+step+(sandal?' sandal':'')+(spent?' spent':'')} ref={ref}>
      {burner && <button type="button" className="offering-censer" disabled={step!=='insert'} onClick={onInsert}
        aria-label={step==='insert' ? '三支香一同入炉' : '香炉'}>
        <Censer />
      </button>}
      {(step==='take' || step==='light' || step==='lighting') && <div className="offering-candle" aria-hidden="true"><i /></div>}
      {step !== 'take' && positions.map((_,i) => <div className="offering-stick" key={i} aria-hidden="true">
        <i className="offering-flame" />
        <svg className="offering-smoke" viewBox="0 0 80 180" fill="none">
          <path d="M40 180 C58 138 6 130 41 94 S86 45 35 0" />
          <path d="M40 180 C17 128 67 132 40 80 S12 30 54 0" />
        </svg>
      </div>)}
      {showHands && <>
        <canvas aria-hidden="true" />
        <span hidden className="grip-fallback" />
        <span hidden className="grip-fallback" />
      </>}
    </div>
  );
}
