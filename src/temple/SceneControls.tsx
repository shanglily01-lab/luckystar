import {useState,useEffect,useRef,type ReactNode} from 'react';
import {hallOf,type HallId} from './catalog';
import {DetailContext,sceneImage} from './images';
export function Plaque({ text }: { text: string }) {
  const chars = [...text];
  return (
    <span className={chars.length > 3 ? 'plaque long' : 'plaque'} data-count={chars.length}>
      <span>
        {chars.map((ch, index) => <i key={index}>{ch}</i>)}
      </span>
    </span>
  );
}

export function WalkHit({
  dir,
  label,
  onClick,
}: {
  dir: 'back' | 'ahead' | 'leave';
  label: string;
  onClick: () => void;
}) {
  return (
    <button className={`walk-hit walk-${dir}`} type="button" onClick={onClick} aria-label={label}>
      <span className="way-sign">
        {dir === 'ahead' ? null : <i aria-hidden="true">←</i>}
        <b>{label}</b>
        {dir === 'ahead' ? <i aria-hidden="true">→</i> : null}
      </span>
    </button>
  );
}

export function WaysHit({ onClick }: { onClick: () => void }) {
  return (
    <button className="ways-hit" type="button" onClick={onClick} aria-label="快速到达">
      快速到达
    </button>
  );
}

export function ScenePan({ watch, title, focus, note, etiquette, entrances, children }: { watch: string; title: string; focus?: string; note?: string; etiquette?: string; entrances?: ReactNode; children: ReactNode }) {
  const [detail, setDetail] = useState<string | null>(null);
  const zoomed = detail === watch;

  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    // Hit-test transparent calligraphy without taking clicks away from the doors.
    const verses=Array.from(el.querySelectorAll<HTMLElement>('[data-verse]'));
    let hovered:HTMLElement|undefined;
    const showVerse=(target?:HTMLElement)=>{
      if(target===hovered)return;
      hovered?.removeAttribute('data-reading');
      target?.setAttribute('data-reading','');
      hovered=target;
    };
    const inspect=(e:PointerEvent)=>{
      if(e.pointerType==='touch')return;
      showVerse(verses.find(v=>{
        const r=v.getBoundingClientRect();
        return e.clientX>=r.left-3&&e.clientX<=r.right+3&&e.clientY>=r.top&&e.clientY<=r.bottom;
      }));
    };
    const hide=()=>showVerse();
    if(verses.length){
      el.addEventListener('pointermove',inspect);
      el.addEventListener('pointerleave',hide);
    }
    const syncCaption = () => {
      const scene = el.firstElementChild;
      if (!(scene instanceof HTMLElement)) return;
      const shift = el.scrollLeft + el.clientWidth / 2 - scene.clientWidth / 2;
      el.style.setProperty('--caption-shift', `${shift}px`);
    };
    const center = () => {
      if (el.scrollWidth > el.clientWidth + 1) {
        el.scrollLeft = (el.scrollWidth - el.clientWidth) / 2;
      }
      syncCaption();
    };
    center();
    const frame = window.requestAnimationFrame(center);
    const observer = new ResizeObserver(center);
    observer.observe(el);
    if (el.firstElementChild) observer.observe(el.firstElementChild);
    el.addEventListener('scroll', syncCaption, { passive: true });
    window.addEventListener('resize', center);
    return () => {
      window.cancelAnimationFrame(frame);
      observer.disconnect();
      el.removeEventListener('pointermove',inspect);
      el.removeEventListener('pointerleave',hide);
      hide();
      el.removeEventListener('scroll', syncCaption);
      window.removeEventListener('resize', center);
    };
  }, [watch, zoomed]);
  return <>
    <div className="scene-heading">
      <div><strong>{title}</strong>{focus && <span>{focus}</span>}</div>
      <button type="button" aria-pressed={zoomed} onClick={()=>setDetail(zoomed ? null : watch)}>
        <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
          <circle cx="8" cy="8" r="6"/><path d="M12.5 12.5 18 18M5 8h6"/>{!zoomed && <path d="M8 5v6"/>}
        </svg>
        {zoomed ? '恢复全景' : '放大细看'}
      </button>
    </div>
    <div className={zoomed ? 'scene-pan is-zoomed' : 'scene-pan'} ref={ref}><DetailContext.Provider value={zoomed}>{children}</DetailContext.Provider></div>
    {entrances}
    {note && !zoomed && <div className="scene-context">
      <p>{note}</p>
      {etiquette && <p><b>参礼提示</b>{etiquette}</p>}
    </div>}
  </>;
}

export function SceneDock({
  actions,
}: {
  actions: { label: string; onClick: () => void; disabled?: boolean; primary?: boolean }[];
}) {
  const menu = useRef<HTMLDialogElement>(null);
  const visible = actions.length > 3 ? 2 : actions.length;
  const button = (action: typeof actions[number]) => (
    <button key={action.label} type="button" className={action.primary ? 'is-primary' : undefined}
      disabled={action.disabled} onClick={() => { menu.current?.close(); action.onClick(); }}>
      {action.label}
    </button>
  );
  return <div className="scene-dock">
    {actions.slice(0,visible).map(button)}
    {visible < actions.length && <>
      <button type="button" aria-haspopup="dialog" onClick={()=>menu.current?.showModal()}>更多</button>
      <dialog ref={menu} className="scene-more" aria-label="更多操作">
        {actions.slice(visible).map(button)}
        <button type="button" onClick={()=>menu.current?.close()}>收起</button>
      </dialog>
    </>}
  </div>;
}

export function DoorHit({ side, label, onClick }: {
  side: 'left' | 'right' | 'center' | 'tower';
  label: string;
  onClick: () => void;
}) {
  return <button className={`door-hit door-${side}`} type="button" onClick={onClick} aria-label={label} />;
}

// Keep the actual doorways tappable, with a separate, unobstructed row of signs.
export function MainAction({ label, onClick }: { label: string; onClick: () => void }) {
  return <nav className="entrances" aria-label="参礼">
    <button type="button" className="entry-sign" onClick={onClick}>
      {label}
    </button>
  </nav>;
}

export function ScenePanel({
  expandable=false,
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  expandable?: boolean;
}) {
  const [expanded,setExpanded]=useState(false);
  return (
    <div className="scene-panel" data-expanded={expanded} role="dialog" aria-label={title}>
      <div className="panel-heading">
        <h2>{title}</h2>
        {expandable&&<button className="panel-expand" type="button" aria-expanded={expanded} onClick={()=>setExpanded(!expanded)}>{expanded?'还原':'展开'}</button>}
        <button className="panel-close" type="button" onClick={onClose} aria-label="收起">×</button>
      </div>
      <div className="panel-body">{children}</div>
    </div>
  );
}

export function StageFill({ src }: { src: string }) {
  return <img className="stage-fill" {...sceneImage(src)} alt="" aria-hidden="true" />;
}

export function BurnNotices({
  halls,
  onAck,
}: {
  halls: string[];
  onAck: (id: string) => void;
}) {
  if (!halls.length) return null;
  return (
    <>
      {halls.map((id) => (
        <div key={id} className="burn-notice" role="status">
          <p>{hallOf(id as HallId).name}所供之香已焚尽。</p>
          <button className="ghost" type="button" onClick={() => onAck(id)}>知悉</button>
        </div>
      ))}
    </>
  );
}
