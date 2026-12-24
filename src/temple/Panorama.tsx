import { useState } from 'react';
import { HallGuide } from './HallGuide';
import { NightLights } from './NightLights';
import { MapThumbnail } from './images';
import { MAP_PINS, type Place } from './roads';
import { hallOf, type HallId } from './catalog';
import { VisitorNeedProfile } from './VisitorPresence';
import type { VisitorLook } from './visitor';

export function Panorama({
  current,
  visitor,
  loggedIn,
  onFill,
  onPick,
  onBack,
  onGate,
  home = false,
}: {
  current: Place;
  visitor: VisitorLook | null;
  loggedIn: boolean;
  onFill: () => void;
  onPick: (id: HallId) => void;
  onBack: () => void;
  onGate: () => void;
  home?: boolean;
}) {
  const [guide, setGuide] = useState<HallId | null>(null);
  const here = current === 'map' ? '' : current === 'path' ? 'gate' : current.startsWith('road:') ? current.split(':')[2] : current;

  const currentHall = MAP_PINS.find(pin=>pin.id===here)?.id ?? 'gate';
  function pick(id: HallId) {
    if (visitor) onPick(id);
    else if (id === 'gate') onGate();
    else setGuide(id);
  }

  return (
    <section className={home ? 'temple is-stage is-home' : 'temple is-stage'}>
      <img className="stage-fill" src="/temple/panorama.jpg?v=1" alt="" aria-hidden="true" />
      {!visitor && <VisitorNeedProfile loggedIn={loggedIn} onFill={onFill} />}
      {guide && <HallGuide initial={guide} onClose={()=>setGuide(null)} />}
      <figure className="scene scene-map">
        <button type="button" className="ways-hit guide-open" onClick={()=>setGuide(currentHall)}>参礼导览</button>
        <img className="facade" width={1280} height={720} fetchPriority="high" src="/temple/panorama.jpg?v=1" alt="栖云寺全景" />
        <NightLights src="/temple/panorama.jpg?v=1" />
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
          <button className="ways-hit" type="button" onClick={onGate} aria-label="去山门">
            去山门
          </button>
        ) : (
          <button className="walk-hit walk-back" type="button" onClick={onBack} aria-label="返回">
            <span className="way-sign">
              <i aria-hidden="true">←</i>
              <b>返回</b>
            </span>
          </button>
        )}
      </figure>
      <p className="map-caption">{!visitor ? '轻触殿堂图阅览导览，登录后可入寺参礼。' : home ? '初入山门，净手摄心。轻触殿堂图参礼。' : '轻触殿堂图，循山径前往参礼。'}</p>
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
        <button type="button" onClick={()=>setGuide(currentHall)}>参礼导览</button>
        {home ? <button type="button" onClick={onGate}>去山门</button> : <button type="button" onClick={onBack}>返回</button>}
      </div>
    </section>
  );
}
