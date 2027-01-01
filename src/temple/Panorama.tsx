import {useTranslate} from '../language';
import {Breeze} from './Environment';
import {useAuth} from '../auth';
import { lazy, Suspense, useCallback, useState } from 'react';
import { HallGuide } from './HallGuide';
import { NightLights } from './NightLights';
import { MapThumbnail, panoramaSrc } from './images';
import { MAP_PINS, type Place } from './roads';
import { ROUTES,hallOf, type HallId, type RouteMode } from './catalog';

const FireworkShow=lazy(()=>import('./FireworkShow').then(m=>({default:m.FireworkShow})));

export function Panorama({
  current,
  loggedIn,
  onPick,
  onBack,
  mode,
  washed,
  bowed,
  entranceCount,
  home = false,
}: {
  current: Place;
  loggedIn: boolean;
  onPick: (id: HallId,route:RouteMode) => void;
  onBack: () => void;
  mode:RouteMode;washed:boolean;bowed:string[];
  entranceCount:number;
  home?: boolean;
}) {
  const tr = useTranslate();
  const [show,setShow]=useState(false);
  const closeShow=useCallback(()=>setShow(false),[]);
  const [guide, setGuide] = useState<HallId | null>(null);
  const here = current === 'map' ? '' : current === 'path' ? 'gate' : current.startsWith('road:') ? current.split(':')[2] : current;

  const currentHall = MAP_PINS.find(pin=>pin.id===here)?.id ?? 'gate';
  const [route,choose]=useState(mode);
  const stops=ROUTES[route];
  const pins=MAP_PINS.filter(pin=>stops.includes(pin.id)).map((pin,i)=>({...pin,step:i+1}));
  const start=washed?stops[1]:'gate';
  const gateLabel=washed?'往'+pins[1].label:route==='礼佛'?'净手礼佛':loggedIn?'去山门':'游客入寺';
  const onGate=()=>onPick(start,route);
  const backLabel='返回'+(current.startsWith('road:')?'山路':MAP_PINS.find(p=>p.id===here)?.label??'原处');

  const announcement=useAuth().session?.announcement;
  return (
    <section className={home ? 'temple is-stage is-home' : 'temple is-stage'}>
      <img className="stage-fill" src={panoramaSrc} alt="" aria-hidden="true" decoding="async" />
      {show && <Suspense fallback={<p role="status" className="flash">正在准备烟花秀…</p>}><FireworkShow onClose={closeShow}/></Suspense>}
      {guide && <HallGuide initial={guide} onClose={()=>setGuide(null)} />}
      <figure className="scene scene-map">
        <button type="button" className="ways-hit guide-open" onClick={()=>setGuide(currentHall)}>{tr('参礼导览')}</button>
        <img className="facade" width={1280} height={720} fetchPriority="high" decoding="async" src={panoramaSrc} alt="栖云寺全景" />
        <NightLights src={panoramaSrc} />
        <Breeze/>
        {home && <button className="ways-hit show-start" type="button" onClick={()=>setShow(true)}>{tr('烟花秀')}</button>}
        {home && <div className="entrance-count" title={tr('今日到访估算，含模拟人数')}>
          <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
            <circle cx="9" cy="7" r="3.5" /><path d="M2 20v-2a7 6 0 0 1 14 0v2M16 4a3.5 3.5 0 0 1 0 7m2 2q4 1 4 7"/>
          </svg>
          {tr('今日入寺')} <strong>{entranceCount.toLocaleString('zh-CN')}</strong> {tr('人')}
        </div>}
        {pins.map((pin) => (
          <button
            key={pin.id}
            className={[
              'map-pin',
              here === pin.id ? 'is-here' : '',
              pin.y < 32 ? 'is-card-below' : '',
              pin.x < 22 ? 'is-card-start' : '',
              pin.x > 78 ? 'is-card-end' : '',
            ].filter(Boolean).join(' ')}
            style={{ left: `${pin.x}%`, top: `${pin.y}%` }}
            type="button"
            onClick={() => onPick(pin.id,route)}
            aria-label={`${pin.step} ${tr(pin.label)}`}
          >
            <i>{pin.step}</i>
            <span className="map-pin-card">
              <MapThumbnail src={pin.thumb} />
              <b>{tr(pin.label)}<small>{tr(pin.id===here?'当前位置':bowed.includes(pin.id)?'已礼拜':hallOf(pin.id).focus.split(' · ')[0])}</small></b>
            </span>
          </button>
        ))}
        {home ? (
          <button className="ways-hit" type="button" data-next onClick={onGate} aria-label={tr(gateLabel)}>
            {tr(gateLabel)}
          </button>
        ) : (
          <button className="walk-hit walk-back" type="button" data-next onClick={onBack} aria-label={tr(backLabel)}>
            <span className="way-sign">
              <i aria-hidden="true">←</i>
              <b>{tr(backLabel)}</b>
            </span>
          </button>
        )}
      </figure>
      <div className="route-picker" role="group" aria-label={tr('选择路线')}>
        {(['游园','礼佛'] as const).map(r=><button type="button" key={r} aria-pressed={route===r} onClick={()=>choose(r)}>
          {tr(r==='游园'?'游园 · 全寺十三站':'礼佛 · 八处殿阁')}
        </button>)}
      </div>
      <p className="map-caption">{announcement || tr(route==='游园'?'沿山路逐站游览，点地图可直达。':'净手后直达各殿阁，可直接礼拜，上香随愿。')}</p>
      <ol className="map-legend">
        {pins.map((pin) => (
          <li key={pin.id}>
            <button type="button" aria-current={pin.id===here?"location":undefined} onClick={() => onPick(pin.id,route)}>
              <MapThumbnail src={pin.thumb} />
              <span>{pin.step} {tr(pin.label)}<small>{tr(pin.id===here?'当前位置':bowed.includes(pin.id)?'已礼拜':hallOf(pin.id).focus.split(' · ')[0])}</small></span>
            </button>
          </li>
        ))}
      </ol>
      <div className="scene-dock">
        {home && <button type="button" onClick={()=>setShow(true)}>{tr('烟花秀')}</button>}
        <button type="button" onClick={()=>setGuide(currentHall)}>{tr('参礼导览')}</button>
        {home ? <button type="button" data-next onClick={onGate}>{tr(gateLabel)}</button> : <button type="button" data-next onClick={onBack}>{tr(backLabel)}</button>}
      </div>
    </section>
  );
}
