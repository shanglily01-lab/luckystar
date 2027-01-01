import {useTranslate} from '../language';
import {useState,useEffect,useRef,type ReactNode} from 'react';
import {hallOf,type HallId} from './catalog';
import {DetailContext,sceneImage} from './images';
export function Plaque({ text }: { text: string }) {
  const chars = [...text];
  return (
    <span translate="no" lang="zh-CN" className={chars.length > 3 ? 'plaque long' : 'plaque'} data-count={chars.length}>
      <span>
        {chars.map((ch, index) => <i key={index}>{ch}</i>)}
      </span>
    </span>
  );
}

export function ScenePan({ watch, title, focus, note, etiquette, entrances, children }: { watch: string; title: string; focus?: string; note?: string; etiquette?: string; entrances?: ReactNode; children: ReactNode }) {
  const tr = useTranslate();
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
      <div><strong>{tr(title)}</strong>{focus && <span>{tr(focus)}</span>}</div>
      <button type="button" aria-pressed={zoomed} onClick={()=>setDetail(zoomed ? null : watch)}>
        <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
          <circle cx="8" cy="8" r="6"/><path d="M12.5 12.5 18 18M5 8h6"/>{!zoomed && <path d="M8 5v6"/>}
        </svg>
        {tr(zoomed ? '恢复全景' : '放大细看')}
      </button>
    </div>
    <div className={zoomed ? 'scene-pan is-zoomed' : 'scene-pan'} ref={ref}><DetailContext.Provider value={zoomed}>{children}</DetailContext.Provider></div>
    {entrances}
    {note && !zoomed && <div className="scene-context">
      <p>{note}</p>
      {etiquette && <p><b>{tr('参礼提示')}</b>{etiquette}</p>}
    </div>}
  </>;
}

type Action = {label:string;onClick:()=>void;primary?:boolean};
export function RouteBar({route,step,total,onMap,back,next,actions=[],extra=[],inside=false}:{
  route:string;step:number;total:number;onMap:()=>void;
  back?:Action;next?:Action;actions?:Action[];extra?:Action[];inside?:boolean;
}) {
  const tr = useTranslate();
  const menu=useRef<HTMLDialogElement>(null);
  const button=(a:Action,cls:string)=><button type="button" key={a.label} className={cls}
    data-primary={!!a.primary} onClick={()=>{menu.current?.close();a.onClick()}}>{tr(a.label)}</button>;
  return <nav className="entrances route-bar" data-inside={inside} data-road={!actions.length} aria-label={tr(route+'路线')}>
    {back&&button(back,'route-back')}
    <button type="button" className="route-map" onClick={onMap}>
      <span>{tr(route+'地图')}</span><small>{tr('第')} {step} / {total} {tr('站')}</small>
    </button>
    {actions.length>0&&<div className={inside?'route-actions hall-actions':'route-actions'}>
      {actions.map((a,i)=>button(a,i===0||inside&&i===actions.length-1?'entry-sign':'local-action'))}
    </div>}
    {extra.length>0&&<>
      <button type="button" className="route-more" aria-haspopup="dialog" onClick={()=>menu.current?.showModal()}>{tr('更多')}</button>
      <dialog className="scene-more" aria-label={tr('更多操作')} ref={menu}>
        {extra.map(a=>button(a,'menu-option'))}
        <button type="button" onClick={()=>menu.current?.close()}>{tr('收起')}</button>
      </dialog>
    </>}
    {next&&button(next,'route-next')}
  </nav>;
}

export function DoorHit({ side, label, onClick }: {
  side: 'left' | 'right' | 'center' | 'tower';
  label: string;
  onClick: () => void;
}) {
  const tr = useTranslate();
  return <button className={`door-hit door-${side}`} type="button" onClick={onClick} aria-label={tr(label)} />;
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
  const tr = useTranslate();
  const [expanded,setExpanded]=useState(false);
  return (
    <div className="scene-panel" data-expanded={expanded} role="dialog" aria-label={tr(title)}>
      <div className="panel-heading">
        <h2>{tr(title)}</h2>
        {expandable&&<button className="panel-expand" type="button" aria-expanded={expanded} onClick={()=>setExpanded(!expanded)}>{tr(expanded?'还原':'展开')}</button>}
        <button className="panel-close" type="button" onClick={onClose} aria-label={tr('收起')}>×</button>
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
  const tr = useTranslate();
  if (!halls.length) return null;
  return (
    <>
      {halls.map((id) => (
        <div key={id} className="burn-notice" role="status">
          <p>{hallOf(id as HallId).name}所供之香已焚尽。</p>
          <button className="ghost" type="button" onClick={() => onAck(id)}>{tr('知悉')}</button>
        </div>
      ))}
    </>
  );
}
