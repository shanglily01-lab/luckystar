import { useEffect, useEffectEvent, useRef } from 'react';
import { Censer } from './Vessels';
import type { VisitorLook } from './visitor';
import { Pilgrim, renderBow } from './Pilgrim';
import { imageUrl, mobileAssets } from './images';
import './incense.css';

export type IncenseStep = 'take' | 'light' | 'lighting' | 'hold' | 'insert' | 'inserting' | 'still' | 'bowing' | 'done';
export const bowInterval=3;
export const durations = {
  light:600, lighting:1750, hold:750, bowing:3000, still:bowInterval*1000,
  insert:450, inserting:1150, done:1150,
};
const positions = [-1, 0, 1];
const ease = (t: number) => .5 - .5 * Math.cos(Math.PI * Math.max(0, Math.min(t,1)));
const mix = (a: number, b: number, p: number) => a + (b-a)*p;

// Coordinates are relative to a square centred on the courtyard, in units of scene height.
function motion(step: IncenseStep, t: number, reduced: boolean) {
  const lighting = step === 'lighting';
  const inserting = step === 'inserting';
  const planted = step === 'done';
  const tilt = lighting && !reduced ? ease(t/.24) - ease((t-.39)/.19) : 0;
  const shake = lighting && !reduced && t>.58 && t<.85 ? Math.sin((t-.58)/.27 * Math.PI*2) * Math.sin((t-.58)/.27 * Math.PI) : 0;
  const raised = lighting ? ease((t-.8)/.2) : step === 'light' ? 0 : 1;
  const take = step === 'light' && !reduced ? 1-ease(t/.55) : 0;
  // Withdraw both hands only after the bundle reaches the ash.
  const lift = inserting ? ease(t/.40) : 0;
  const lower = inserting ? ease((t-.40)/.37) : 0;
  const release = inserting ? ease((t-.77)/.23) : 0;
  const angle = -.67*tilt + .11*shake;
  const x = .5 + .018*shake;
  const y = planted ? .712 : .87 - raised*.16 - tilt*.04 + take*.52 - lift*.13 + lower*.132;
  const spacing = mix(.007, .025, planted ? 1 : lift);
  const sticks = positions.map(side => ({
    x: x + side*spacing, y, angle: angle + side*.025*(planted ? 0 : 1-lift),
  }));
  return {sticks, x:x+.029*Math.sin(angle), y:y-.029*Math.cos(angle)+.56*release, angle};
}

export function IncenseStage({ step, visitor, sandal, spent, onComplete, onCountdown }: {
  step: IncenseStep; visitor: VisitorLook | null; sandal: boolean; spent: boolean; onComplete: () => void; onCountdown: (seconds:number) => void;
}) {
  const complete = useEffectEvent(onComplete);
  const countdown = useEffectEvent(onCountdown);
  const ref = useRef<HTMLDivElement>(null);
  const avatar = useRef<HTMLDivElement>(null);
  const female = visitor?.gender === 'female';
  const hands = imageUrl('/temple/pov-incense-'+(female?'woman':'man')+'-middle.png',mobileAssets()?640:0);
  useEffect(() => {
    const el = ref.current!;
    if (step === 'take') return;
    const sticks = el.querySelectorAll<HTMLElement>('.offering-stick');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const grip = el.querySelector<HTMLElement>('.offering-hands')!;
    const duration = durations[step];
    let start = performance.now();
    let elapsed = 0, timer = 0;
    let finished = false;
    const cancel = () => { cancelAnimationFrame(frame); window.clearTimeout(timer); };
    let frame = 0;
    function update(now: number) {
      cancel();
      if (finished || document.hidden) return;
      const ms = Math.max(0, elapsed + now - start);
      const t = Math.min(1,ms / duration);
      if (step === 'bowing') {
        renderBow(avatar.current!, t, reduced);
      } else if (step === 'still') {
        if (t < 1) countdown(Math.ceil((duration-ms)/1000));
      } else {
        const pose = motion(step, reduced ? 1 : t, reduced);
        pose.sticks.forEach(({x,y,angle},i) => {
          const stick = sticks[i];
          stick.style.left = x*100+'%';
          stick.style.top = y*100+'%';
          stick.style.transform = 'translate(-50%,-100%) rotate('+angle+'rad)';
        });
        grip.style.left = pose.x*100+'%';
        grip.style.top = pose.y*100+'%';
        grip.style.transform = 'translate(-50.6%,var(--anchor)) rotate('+pose.angle*.48+'rad)';
      }
      if (t === 1) {
        finished = true;
        complete();
      } else if (step === 'still' || step === 'hold' || step === 'insert' || step === 'done') {
        timer = window.setTimeout(()=>update(performance.now()), Math.min(duration-ms, 1000-ms%1000));
      } else {
        frame = requestAnimationFrame(update);
      }
    }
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
    return () => {
      cancel();
      document.removeEventListener('visibilitychange',visibility);
    };
  }, [step]);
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
      <div aria-hidden="true" className={'offering-hands'+(female?' female':'')} style={{backgroundImage:'url('+hands+')'}} />
      <div className="standing-visitor" data-age={visitor?.band} aria-hidden="true">
        <Pilgrim visitor={visitor} ref={avatar} pose="stand" />
      </div>
    </div>
  );
}
