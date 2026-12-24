import { useEffect, useRef } from 'react';
import { Censer } from './Vessels';
import type { VisitorLook } from './visitor';
import type { Grip, incenseHands } from './incenseHands';
import './incense.css';

export type IncenseStep = 'take' | 'light' | 'lighting' | 'hold' | 'insert' | 'inserting' | 'still' | 'bowing' | 'done';
export const LIGHT_MS = 2750;
export const PLACE_MS = 1350;
export const BOW_MS = 2650;
export const offerings = ['中间 · 供养佛', '右边 · 供养法', '左边 · 供养僧'];
const positions = [.5, .544, .456];
const ease = (t: number) => .5 - .5 * Math.cos(Math.PI * Math.max(0, Math.min(t,1)));
const mix = (a: number, b: number, p: number) => a + (b-a)*p;

// Coordinates are relative to a square centred on the courtyard, in units of scene height.
function motion(step: IncenseStep, placed: number, t: number, reduced: boolean, joining: boolean) {
  const lighting = step === 'lighting';
  const inserting = step === 'inserting';
  const placing = step === 'insert' || inserting;
  const prayer = step === 'bowing' || step === 'still';
  const bow = step === 'bowing' && !reduced ? ease(t/.4) - ease((t-.57)/.43) : 0;
  const tilt = lighting && !reduced ? ease(t/.24) - ease((t-.39)/.19) : 0;
  const shake = lighting && !reduced && t>.58 && t<.85 ? Math.sin((t-.58)/.27 * Math.PI*4) * Math.sin((t-.58)/.27 * Math.PI) : 0;
  const approach = placing ? (inserting || placed > 0 || reduced ? 1 : ease(t/.55)) : 0;
  const travel = inserting ? ease(t/.53) : 0;
  const lower = inserting ? ease((t-.52)/.23) : 0;
  const release = inserting ? ease((t-.75)/.25) : 0;
  const raised = step==='hold' || placing ? 1 : lighting ? ease((t-.8)/.2) : 0;
  const take = step==='light' && !reduced ? 1-ease(t/.55) : 0;
  const angle = -.67*tilt + .11*shake;
  const x = .5 - .19*approach + .018*shake;
  const y = .87 - raised*.16 - tilt*.04 + approach*.075 + take*.52;
  const target = positions[placed] ?? .5;
  const nextX = mix(x,target,travel);
  const nextY = mix(y,.58,travel) + .132*lower;
  const sticks = positions.map((slot,i) => {
    const planted = i<placed || prayer || step==='done';
    const active = i===placed && inserting;
    const offset = (slot-.5)*.25;
    return {x: planted ? slot : active ? nextX + offset*(1-travel) : x+offset,
      y: planted ? .712 : active ? nextY : y,
      angle: planted ? 0 : angle + offset*3*(active ? 1-travel : 1)};
  });
  const grips: Grip[] = [-1,1].map(side => {
    if (prayer) return {x:.5, y:.81 + bow*.115 + (joining && !reduced ? .38*(1-ease(t/.5)) : 0), angle:0};
    const right = side===1;
    const leaving = placed===2 && inserting;
    const offset = right ? .11 : .054;
    const baseX = right ? mix(nextX,leaving ? .8 : x,release) : x;
    const baseY = right ? mix(nextY,leaving ? 1.2 : y,release) : y + (leaving ? travel*.48 : 0);
    return {x:baseX - side*.005 + Math.sin(angle)*offset, y:baseY-Math.cos(angle)*offset, angle:angle*.46};
  });
  return {sticks, grips, prayer};
}

export function IncenseStage({ step, placed, visitor, sandal, spent, onInsert }: {
  step: IncenseStep; placed: number; visitor: VisitorLook | null; sandal: boolean; spent: boolean; onInsert: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const draw = useRef<Awaited<ReturnType<typeof incenseHands>>>(undefined);
  const previous = useRef(step);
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
      draw.current = (grips, prayer) => {
        layers.forEach((layer, i) => {
          layer.hidden = prayer && i === 1;
          const grip = grips[i];
          layer.style.backgroundImage = 'url(/temple/wash/' + (prayer ? 'prayer' : i ? 'right' : 'left') + '.webp)';
          layer.style.left = (prayer ? 50 : grip.x*100)+'%';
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
    const joining = step === 'still' && previous.current === 'inserting';
    previous.current = step;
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
      const pose = motion(step,placed,reduced ? 1 : t,reduced,joining);
      pose.sticks.forEach(({x,y,angle},i) => {
        const stick = sticks[i];
        stick.style.left = x*100+'%';
        stick.style.top = y*100+'%';
        stick.style.transform = 'translate(-50%,-100%) rotate('+angle+'rad)';
      });
      const night = !!el.closest('[data-night=true]');
      const key = JSON.stringify([pose.grips,night]);
      if (draw.current && key!==last) {
        draw.current(pose.grips, pose.prayer,night,step==='lighting');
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
  }, [step,placed,showHands]);
  const burner = ['take','insert','inserting','still','bowing','done'].includes(step);
  return (
    <div className={'offering-stage phase-'+step+(sandal?' sandal':'')+(spent?' spent':'')} ref={ref}>
      {burner && <button type="button" className="offering-censer" disabled={step!=='insert'} onClick={onInsert}
        aria-label={step==='insert' ? offerings[placed] : '香炉'}>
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
