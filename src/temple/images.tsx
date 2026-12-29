import { createContext, useContext, useId, type CSSProperties } from 'react';

import compactPanorama from '../generated/temple/panorama-960.webp';

// Use the same source for the backdrop, night lighting and the visible map.
const compact = matchMedia('(max-width: 820px), (max-height: 500px)');
export function mobileAssets(){
  const quality=document.documentElement.dataset.quality;
  return quality==='low'||(compact.matches && quality!=='high' && quality!=='medium');
}
export const panoramaSrc = compact.matches
  ? compactPanorama : '/temple/panorama.jpg?v=1';

const variants = import.meta.glob<string>(['../generated/temple/*.webp', '!../generated/temple/offerings-*.webp', '!../generated/temple/panorama-*.webp','!../generated/temple/pov-wash-*.webp'], {
  eager: true, query: '?url', import: 'default',
});

export function imageUrl(src: string, width = 0) {
  const name = src.split('/').pop()?.split('.')[0];
  return variants[`../generated/temple/${name}-${width}.webp`] ?? src;
}

export function saveData() {
  const connection = (navigator as Navigator & {connection?: {saveData?:boolean}}).connection;
  return document.documentElement.dataset.quality === 'low' || !!connection?.saveData;
}

export function nicheAtlas() {
  return imageUrl('/temple/tower/niches.png', mobileAssets() ? (saveData() ? 576 : 864) : 1440);
}

export const DetailContext = createContext(false);

export function ScenePhoto({src, className, alt}: {src:string; className:string; alt:string}) {
  const detail = useContext(DetailContext);
  return <img className={className} {...sceneImage(src, detail)} alt={alt} decoding="async" />;
}

export function sceneImage(src: string, detail = false) {
  const medium = imageUrl(src, 1440);
  const quality=document.documentElement.dataset.quality;
  if(mobileAssets()) {
    const width = detail ? (medium === src ? 1280 : 1440) : saveData() ? 720 : 960;
    const compactSrc = imageUrl(src, width);
    if (compactSrc !== src) return {src:compactSrc, width:16, height:9};
  }
  if(medium!==src&&quality==='medium')return {src:imageUrl(src,1920),width:16,height:9};
  if(medium!==src&&quality==='high')return {src,width:16,height:9};
  return {
    src: medium === src ? imageUrl(src, 1280) : src, width: 16, height: 9,
    srcSet: medium === src ? undefined : `${medium} 1440w, ${imageUrl(src, 1920)} 1920w, ${src} 2560w`,
    // Portrait scenes pan at full height. Keep fine details without requesting 2560px on phones.
    sizes: '(max-width: 820px) and (min-resolution: 3.5dppx) 480px, (max-width: 820px) and (min-resolution: 2.5dppx) 548px, (max-width: 820px) and (min-resolution: 2dppx) 768px, (max-width: 820px) and (orientation: portrait) 960px, (max-height: 500px) 480px, 100vw',
  };
}

export function MapThumbnail({ src }: { src: string }) {
  const small = imageUrl(src, 216);
  return (
    <span className="map-thumbnail">
      <img src={small} alt="" width={216} height={122} decoding="async"
        srcSet={`${small} 216w, ${imageUrl(src, 432)} 432w`}
        sizes="(max-width: 820px) and (orientation: portrait) calc(25vw - 30px), 72px" />
    </span>
  );
}

export function HandImage({ src }: { src: string }) {
  const id = useId();
  // These six RGB overlays were rendered over black. Keep the RGBA assets untouched.
  const matte = /pov-incense-(man|woman)-(child|teen|elder)\.png/.test(src);
  return <>
    {matte && <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
      <filter id={id} colorInterpolationFilters="sRGB" primitiveUnits="objectBoundingBox">
        <feColorMatrix values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  1.1 1.1 1.1 0 -0.06" result="smoke" />
        <feColorMatrix in="SourceGraphic" y="0.45" height="0.55"
          values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  12 12 12 0 -0.52" result="hands" />
        <feMerge><feMergeNode in="smoke" /><feMergeNode in="hands" /></feMerge>
      </filter>
    </svg>}
    <img src={imageUrl(src,mobileAssets()?640:0)} alt="" style={matte ? { '--hand-matte': `url(#${id})` } as CSSProperties : undefined} />
  </>;
}
