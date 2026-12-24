import { useEffect, useEffectEvent, useRef } from 'react';
import { Censer } from './Vessels';
import type { VisitorLook } from './visitor';
import type { Grip, incenseHands } from './incenseHands';
import './incense.css';

export type IncenseStep = 'take' | 'light' | 'lighting' | 'hold' | 'insert' | 'inserting' | 'still' | 'bowing' | 'done';
const durations = {
  light:1000, lighting:2750, hold:1400, bowing:4600, still:5000,
  insert:850, inserting:1600, done:1800,
};
const positions = [-1, 0, 1];
const ease = (t: number) => .5 - .5 * Math.cos(Math.PI * Math.max(0, Math.min(t,1)));
const mix = (a: number, b: number, p: number) => a + (b-a)*p;

// Coordinates are relative to a square centred on the courtyard, in units of scene height.
function motion(step: IncenseStep, t: number, reduced: boolean) {
  const lighting = step === 'lighting';
  const inserting = step === 'inserting';
  const planted = step === 'done';
  const bow = step === 'bowing' ? (ease((t-.10)/.36) - ease((t-.61)/.37)) * (reduced ? .14 : 1) : 0;
  const salute = step === 'bowing' && !reduced ? ease(t/.12) - ease((t-.14)/.21) : 0;
  const tilt = lighting && !reduced ? ease(t/.24) - ease((t-.39)/.19) : 0;
  const shake = lighting && !reduced && t>.58 && t<.85 ? Math.sin((t-.58)/.27 * Math.PI*4) * Math.sin((t-.58)/.27 * Math.PI) : 0;
  const raised = lighting ? ease((t-.8)/.2) : step === 'light' ? 0 : 1;
  const take = step === 'light' && !reduced ? 1-ease(t/.55) : 0;
  // Keep both hands and the entire bundle together through each bow.
  const lift = inserting ? ease(t/.45) : 0;
  const lower = inserting ? ease((t-.45)/.30) : 0;
  const release = inserting ? ease((t-.75)/.25) : 0;
  const angle = -.67*tilt + .11*shake;
  const x = .5 + .018*shake;
  const y = planted ? .712 : .87 - raised*.16 - tilt*.04 + take*.52 + bow*.165 - salute*.057 - lift*.13 + lower*.132;
  const spacing = mix(.007, .025, planted ? 1 : lift);
  const sticks = positions.map(side => ({
    x: x + side*spacing, y, angle: angle + side*.025*(planted ? 0 : 1-lift),
  }));
  const grips: Grip[] = [-1,1].map(side => {
    const offset = .029;
    return {
      x:x + Math.sin(angle)*offset + side*.23*release,
      y:y - Math.cos(angle)*offset + .56*release,
      angle:angle + side*.18*release, bow,
    };
  });
  return {sticks, grips, bow};
}

export function IncenseStage({ step, visitor, sandal, spent, onComplete, onCountdown }: {
  step: IncenseStep; visitor: VisitorLook | null; sandal: boolean; spent: boolean; onComplete: () => void; onCountdown: (seconds:number) => void;
}) {
  const complete = useEffectEvent(onComplete);
  const countdown = useEffectEvent(onCountdown);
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
          layer.style.backgroundImage = 'url(/temple/wash/holding.webp)';
          layer.style.clipPath = i ? 'inset(0 0 0 50%)' : 'inset(0 50% 0 0)';
          layer.style.left = (grip.x*100)+'%';
          layer.style.top = grip.y*100+'%';
          layer.style.transform = 'translate(-50%,-50%) rotate('+grip.angle+'rad)';
        });
      };
      refresh.current();
    }
    fallback();
    canvas.addEventListener('webglcontextlost', fallback, {signal:controller.signal});
    import('./incenseHands').then(({incenseHands}) => incenseHands(canvas, visitor, controller.signal))
      .then(render => {
        if (controller.signal.aborted) return;
        if (!render || canvas.getContext('webgl2')?.isContextLost()) return;
        canvas.hidden = false;
        ref.current!.querySelectorAll<HTMLElement>('.grip-fallback').forEach(layer => { layer.hidden = true; });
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
    const courtyard = el.parentElement!.querySelector<HTMLElement>('.incense-courtyard')!;
    const duration = durations[step];
    let start = performance.now();
    let elapsed = 0, timer = 0;
    let finished = false;
    const cancel = () => { cancelAnimationFrame(frame); window.clearTimeout(timer); };
    let frame = 0;
    let last = '';
    let previousDraw: typeof draw.current;
    function update(now: number) {
      cancel();
      if (finished || document.hidden) return;
      const ms = Math.max(0, elapsed + now - start);
      const t = Math.min(1,ms / duration);
      const pose = motion(step, reduced && step !== 'bowing' ? 1 : t, reduced);
      if (step === 'bowing') {
        // The visitor looks down toward the courtyard while both hands move
        // independently of the background, keeping the three shafts together.
        courtyard.style.transform = 'scale('+(1+.42*pose.bow)+')';
      }
      if (step === 'still' && t < 1) countdown(Math.ceil((duration-ms)/1000));
      pose.sticks.forEach(({x,y,angle},i) => {
        const stick = sticks[i];
        stick.style.left = x*100+'%';
        stick.style.top = y*100+'%';
        stick.style.transform = 'translate(-50%,-100%) rotate('+angle+'rad) scaleY('+(1-.20*pose.bow)+')';
      });
      const night = !!el.closest('[data-night=true]');
      const key = JSON.stringify([pose.grips,night]);
      if (draw.current && (key!==last || draw.current!==previousDraw)) {
        previousDraw = draw.current;
        draw.current(pose.grips,night,step==='lighting');
        last = key;
      }
      if (t === 1) {
        finished = true;
        complete();
      } else if (step === 'still' || step === 'hold' || step === 'insert' || step === 'done') {
        timer = window.setTimeout(refresh.current, Math.min(duration-ms, 1000-ms%1000));
      } else {
        frame = requestAnimationFrame(update);
      }
    }
    refresh.current = () => update(performance.now());
    function visibility() {
      if (document.hidden) {
        cancel();
        elapsed += performance.now()-start;
      } else {
        start = performance.now();
        update(start);
      }
    }
    document.addEventListener('visibilitychange',visibility);
    update(start);
    const theme = new MutationObserver(refresh.current);
    const app = el.closest('.app');
    if (app) theme.observe(app,{attributes:true,attributeFilter:['data-night']});
    return () => {
      cancel();
      theme.disconnect();
      document.removeEventListener('visibilitychange',visibility);
      courtyard.style.transform = '';
    };
  }, [step,showHands]);
  const burner = ['take','insert','inserting','done'].includes(step);
  return (
    <div className={'offering-stage phase-'+step+(sandal?' sandal':'')+(spent?' spent':'')} ref={ref}>
      {burner && <div className="offering-censer" aria-hidden="true"><Censer /></div>}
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
