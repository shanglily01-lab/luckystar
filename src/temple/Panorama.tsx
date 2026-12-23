import { MAP_PINS, type Place } from './roads';
import type { HallId } from './catalog';
import { VisitorBar, VisitorNeedProfile } from './VisitorPresence';
import type { VisitorLook } from './visitor';

export function Panorama({
  current,
  visitor,
  callName,
  loggedIn,
  onFill,
  onPick,
  onBack,
  onGate,
  home = false,
}: {
  current: Place;
  visitor: VisitorLook | null;
  callName: string;
  loggedIn: boolean;
  onFill: () => void;
  onPick: (id: HallId) => void;
  onBack: () => void;
  onGate: () => void;
  home?: boolean;
}) {
  const here = current === 'map' ? '' : current === 'path' ? 'gate' : current.startsWith('road:') ? current.split(':')[2] : current;

  return (
    <section className={home ? 'temple is-stage is-home' : 'temple is-stage'}>
      <img className="stage-fill" src="/temple/panorama.jpg?v=1" alt="" aria-hidden="true" />
      {visitor ? <VisitorBar visitor={visitor} callName={callName} /> : <VisitorNeedProfile loggedIn={loggedIn} onFill={onFill} />}
      <figure className="scene scene-map">
        <img className="facade" src="/temple/panorama.jpg?v=1" alt="栖云寺全景" />
        {MAP_PINS.map((pin) => (
          <button
            key={pin.id}
            className={here === pin.id ? 'map-pin is-here' : 'map-pin'}
            style={{ left: `${pin.x}%`, top: `${pin.y}%` }}
            type="button"
            onClick={() => onPick(pin.id)}
            aria-label={`${pin.step} ${pin.label}`}
          >
            <img src={pin.thumb} alt="" />
            <i>{pin.step}</i>
            <b>{pin.label}</b>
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
        <p className="scene-caption">{home ? '点缩略图去那一处。先到山门净手。' : '点缩略图去那一处。殿与殿之间要先走山路。'}</p>
      </figure>
      <ol className="map-legend">
        {MAP_PINS.map((pin) => (
          <li key={pin.id}>
            <button type="button" onClick={() => onPick(pin.id)}>
              <img src={pin.thumb} alt="" />
              <span>{pin.step} {pin.label}</span>
            </button>
          </li>
        ))}
      </ol>
      <div className="scene-dock">
        {home ? <button type="button" onClick={onGate}>去山门</button> : <button type="button" onClick={onBack}>返回</button>}
      </div>
    </section>
  );
}
