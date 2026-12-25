import type { Ref } from 'react';
import type { VisitorLook } from './visitor';
import './pilgrim.css';

export function Pilgrim({ visitor, pose, seat, ref, onReady }: {
  visitor: VisitorLook | null;
  pose: 'stand' | 'kneel';
  seat?: 'left' | 'right';
  ref: Ref<HTMLDivElement>;
  onReady?: () => void;
}) {
  const who = visitor?.gender === 'female' ? 'woman' : 'man';
  const src = '/temple/poses/' + who + '-' + pose + '.webp' + '?v=3';
  return <div ref={ref} className="pilgrim" data-pose={pose} data-seat={seat}
    data-age={visitor?.band} aria-hidden="true" style={{ backgroundImage: 'url('+src+')' }}>
    {onReady && <img hidden src={src} alt="" onLoad={onReady} onError={onReady} />}
  </div>;
}

// Each row holds six frames of the articulated movement from upright to full bow.
export function renderBow(node: HTMLDivElement, t: number, reduced: boolean) {
  // Pause at full depth for one second before straightening with the incense.
  const progress = Math.max(0, Math.min(1, (t-.04)/.36, (1-t)/.38));
  const frame = Math.round((reduced ? 7 : 35) * (.5-.5*Math.cos(Math.PI*progress)));
  const position = (frame%6)*20+'% '+Math.floor(frame/6)*20+'%';
  if (node.style.backgroundPosition !== position) node.style.backgroundPosition = position;
}
