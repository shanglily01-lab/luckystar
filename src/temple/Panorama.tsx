import {Breeze} from './Environment';
import {useAuth} from '../auth';
import { lazy, Suspense, useCallback, useState } from 'react';
import { HallGuide } from './HallGuide';
import { NightLights } from './NightLights';
import { MapThumbnail, panoramaSrc } from './images';
import { MAP_PINS, type Place } from './roads';
import { hallOf, type HallId } from './catalog';
import { VisitorNeedProfile } from './VisitorPresence';
import type { VisitorLook } from './visitor';

const FireworkShow=lazy(()=>import('./FireworkShow').then(m=>({default:m.FireworkShow})));

export function Panorama({
  current,
  visitor,
  loggedIn,
  onFill,
  onPick,
  onBack,
  onGate,
  entranceCount,
  home = false,
}: {
  current: Place;
  visitor: VisitorLook | null;
  loggedIn: boolean;
  onFill: () => void;
  onPick: (id: HallId) => void;
  onBack: () => void;
  onGate: () => void;
  entranceCount:number;
  home?: boolean;
}) {
  const [show,setShow]=useState(false);
  const closeShow=useCallback(()=>setShow(false),[]);
  const [guide, setGuide] = useState<HallId | null>(null);
  const here = current === 'map' ? '' : current === 'path' ? 'gate' : current.startsWith('road:') ? current.split(':')[2] : current;

  const currentHall = MAP_PINS.find(pin=>pin.id===here)?.id ?? 'gate';
  function pick(id: HallId) {
    if (visitor) onPick(id);
    else if (id === 'gate') onGate();
    else setGuide(id);
  }

  const announcement=useAuth().session?.announcement;
  return (
    <section className={home ? 'temple is-stage is-home' : 'temple is-stage'}>
      <img className="stage-fill" src={panoramaSrc} alt="" aria-hidden="true" decoding="async" />
      {!visitor && <VisitorNeedProfile loggedIn={loggedIn} onFill={onFill} />}
      {show && <Suspense fallback={<p role="status" className="flash">正在准备烟花秀…</p>}><FireworkShow onClose={closeShow}/></Suspense>}
      {guide && <HallGuide initial={guide} onClose={()=>setGuide(null)} />}
      <figure className="scene scene-map">
        <button type="button" className="ways-hit guide-open" onClick={()=>setGuide(currentHall)}>参礼导览</button>
        <img className="facade" width={1280} height={720} fetchPriority="high" decoding="async" src={panoramaSrc} alt="栖云寺全景" />
        <NightLights src={panoramaSrc} />
        <Breeze/>
        {home && <button className="ways-hit show-start" type="button" onClick={()=>setShow(true)}>烟花秀</button>}
        {home && <div className="entrance-count" title="今日到访估算，含模拟人数">
          <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
            <circle cx="9" cy="7" r="3.5" /><path d="M2 20v-2a7 6 0 0 1 14 0v2M16 4a3.5 3.5 0 0 1 0 7m2 2q4 1 4 7"/>
          </svg>
          今日入寺 <strong>{entranceCount.toLocaleString('zh-CN')}</strong> 人
        </div>}
        {MAP_PINS.map((pin) => (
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
            onClick={() => pick(pin.id)}
            aria-label={`${pin.step} ${pin.label}`}
          >
            <i>{pin.step}</i>
            <span className="map-pin-card">
              <MapThumbnail src={pin.thumb} />
              <b>{pin.label}<small>{hallOf(pin.id).focus.split(' · ')[0]}</small></b>
            </span>
          </button>
        ))}
        {home ? (
          <button className="ways-hit" type="button" data-next onClick={onGate} aria-label="去山门">
            去山门
          </button>
        ) : (
          <button className="walk-hit walk-back" type="button" data-next onClick={onBack} aria-label="返回">
            <span className="way-sign">
              <i aria-hidden="true">←</i>
              <b>返回</b>
            </span>
          </button>
        )}
      </figure>
      <p className="map-caption">{announcement || (!visitor ? '轻触殿堂图阅览导览，登录后可入寺参礼。' : home ? '初入山门，净手摄心。轻触殿堂图参礼。' : '轻触殿堂图，循山径前往参礼。')}</p>
      <ol className="map-legend">
        {MAP_PINS.map((pin) => (
          <li key={pin.id}>
            <button type="button" onClick={() => pick(pin.id)}>
              <MapThumbnail src={pin.thumb} />
              <span>{pin.step} {pin.label}<small>{hallOf(pin.id).focus.split(' · ')[0]}</small></span>
            </button>
          </li>
        ))}
      </ol>
      <div className="scene-dock">
        {home && <button type="button" onClick={()=>setShow(true)}>烟花秀</button>}
        <button type="button" onClick={()=>setGuide(currentHall)}>参礼导览</button>
        {home ? <button type="button" data-next onClick={onGate}>去山门</button> : <button type="button" data-next onClick={onBack}>返回</button>}
      </div>
    </section>
  );
}
