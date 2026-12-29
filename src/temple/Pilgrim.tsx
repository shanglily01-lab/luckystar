import { imageUrl, mobileAssets } from './images';
import type { Ref } from 'react';
import type { VisitorLook } from './visitor';
import './pilgrim.css';

export function Pilgrim({ visitor, pose, seat, ref, onReady,onError }: {
  visitor: VisitorLook | null;
  pose: 'stand' | 'kneel' | 'settle';
  seat?: 'left' | 'right';
  ref: Ref<HTMLDivElement>;
  onError?:()=>void;
  onReady?: () => void;
}) {
  const who = visitor?.gender === 'female' ? 'woman' : 'man';
  const original = '/temple/poses/' + who + '-' + pose + '.webp' + (pose==='stand'?'?v=8':'?v=7');
  const src = mobileAssets() ? imageUrl(original,1152) : original;
  return <div ref={ref} className="pilgrim" data-pose={pose} data-seat={seat}
    data-age={visitor?.band} aria-hidden="true" style={{ backgroundImage: 'url('+src+')' }}>
    {onReady && <img hidden src={src} alt="" onLoad={onReady} onError={onError??onReady} />}
  </div>;
}

// Each row holds six frames of the articulated movement from upright to full bow.
export function renderBow(node: HTMLDivElement, t: number, reduced: boolean) {
  // Maintain a perceptible pause at full depth for both ritual tempos.
  const standing=node.dataset.pose==='stand';
  const down=Math.max(0,Math.min(1,(t-.045)/(standing?.345:.38)));
  const rise=Math.max(0,Math.min(1,(t-(standing?.625:.59))/(standing?.35:.39)));
  const progress=down-rise;
  // In reduced motion hold distinct poses rather than truncating the bow.
  const frame = reduced && standing
    ? (progress < .24 ? 0 : progress < .72 ? 19 : 35)
    : Math.round((reduced ? 7 : 35) * progress*progress*(3-2*progress));
  const position = (frame%6)*20+'% '+Math.floor(frame/6)*20+'%';
  if (node.style.backgroundPosition === position) return;
  node.style.backgroundPosition = position;
  if (standing) node.parentElement?.style.setProperty('--cast-depth',String(1+frame/35));
}
