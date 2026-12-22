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
}: {
  current: Place;
  visitor: VisitorLook | null;
  callName: string;
  loggedIn: boolean;
  onFill: () => void;
  onPick: (id: HallId) => void;
  onBack: () => void;
}) {
  const points = MAP_PINS.map((pin) => `${pin.x},${pin.y}`).join(' ');
  const here = current === 'path' ? 'gate' : current.startsWith('road:') ? current.split(':')[2] : current;

  return (
    <section className="temple is-stage">
      <img className="stage-fill" src="/temple/panorama.jpg?v=1" alt="" aria-hidden="true" />
      {visitor ? <VisitorBar visitor={visitor} callName={callName} /> : <VisitorNeedProfile loggedIn={loggedIn} onFill={onFill} />}
      <figure className="scene scene-map">
        <img className="facade" src="/temple/panorama.jpg?v=1" alt="栖云寺全景" />
        <svg className="map-route" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <polyline points={points} />
        </svg>
        {MAP_PINS.map((pin) => (
          <button
            key={pin.id}
            className={here === pin.id ? 'map-pin is-here' : 'map-pin'}
            style={{ left: `${pin.x}%`, top: `${pin.y}%` }}
            type="button"
            onClick={() => onPick(pin.id)}
          >
            <i>{pin.step}</i>
            <b>{pin.label}</b>
          </button>
        ))}
        <button className="walk-hit walk-back" type="button" onClick={onBack} aria-label="返回">
          <span className="way-sign">
            <i aria-hidden="true">←</i>
            <b>返回</b>
          </span>
        </button>
        <p className="scene-caption">山上全景按游览路线标注。点一处建筑，先走到通往那里的路上。</p>
      </figure>
      <ol className="map-legend">
        {MAP_PINS.map((pin) => (
          <li key={pin.id}>
            <button type="button" onClick={() => onPick(pin.id)}>
              {pin.step} {pin.label}
            </button>
          </li>
        ))}
      </ol>
    </section>
  );
}
