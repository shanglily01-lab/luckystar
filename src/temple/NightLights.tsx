import { createContext, memo, useContext, useMemo } from 'react';
import { DetailContext, panoramaSrc, sceneImage } from './images';
import { lightMask } from './rooflines';

// Centre, horizontal and vertical radius of each lantern in the same frame as the eaves.
type Lamp = [number, number, number, number];
const row = (y: number, rx: number, ry: number, xs: number[]): Lamp[] =>
  xs.map(x => [x, y, rx, ry]);
const lanterns: Record<string, Lamp[]> = {
  gate: [[133,156,10.8,7], [243,151,10.8,7], [353,156,10.8,7]],
  'dizang-yard': [...row(151,6,5,[132,348]),...row(170,4.5,3.6,[132,349])],
  'guanyin-yard': [...row(70,7,5,[121,362]),...row(73,6,5,[167,320]),...row(130,6,5,[124,356])],
  'library-yard': [...row(88,7.4,5.6,[120,175,304,359]),...row(169,7.6,5.5,[104,174,305,380])],
  'mahavira-yard': [...row(130.5,9.1,6.7,[50.5,81,110,142,175,311,344,376,405,433]),
    ...row(159,5,4,[213,271]),...row(171,4.5,3.4,[167,317])],
  'maitreya-yard': [...row(105,5,4,[86,394]),...row(110,5.5,4,[110,370]),...row(111,3.5,3,[161,319])],
  'office-yard': [...row(134,11,8,[137,344]),...row(148,6,4,[64,417])],
  pool: [...row(66,11,15,[9,470]), ...row(79,8,11,[59,421]), ...row(88,7,9,[89,392]),
    ...row(66,5,6,[114,366]),...row(81,5,6,[114,366])],
  'wealth-yard': [...row(126,10,7,[104,377]),...row(186,6,4.5,[5,24,44,65,413,436,457,477])],
  'wenchang-yard': [...row(169,7,5,[98,382]),...row(209,9,6,[34,444])],
  'wenshu-yard': row(159,5.5,4.5,[168,312]),
  'yaoshi-yard': [...row(108,9,7,[63,415]),...row(129,9,7,[61,416]),...row(149,9,7,[61,417]),
    ...row(137,6,5,[137,342]),...row(126,7,5,[200,276])],
  'road-dizang-wealth': [[279,107,5,4],[342,99,6,5]],
  'road-maitreya-mahavira': row(134,6,4.5,[151,190,313,355]),
  'road-office-maitreya': row(115,3.5,2.5,[245,309]),
  'road-pool-library': [[234,67,5,4],[295,62,6,4],[226,117,5,4],[298,115,6,4]],
  'road-wealth-pool': row(75,6,4,[68,93,131]),
  'road-wenchang-yaoshi': row(116,3,2.3,[248,262,282,310,331,349]),
};

export const NightContext = createContext(false);

export function NightLights({ src }: { src: string }) {
  return useContext(NightContext) ? <LightLayer src={src} /> : null;
}

const LightLayer = memo(function LightLayer({ src }: { src: string }) {
  const key = src===panoramaSrc?'panorama':src.split('/').pop()!.split('.')[0];
  const detail = useContext(DetailContext);
  const maskImage = useMemo(() => lightMask(key), [key]);
  if (!maskImage) return null;
  const photo = key === 'panorama' ? { src } : sceneImage(src, detail);
  return (
    <span className="night-lights" aria-hidden="true">
      <img {...photo} alt="" className="lit-surfaces" style={{ maskImage, WebkitMaskImage: maskImage }} />
      {(key==='tower-yard'||key==='panorama')&&<span className={'tower-pearl '+key}><i/></span>}
      <svg viewBox="0 0 480 270" preserveAspectRatio="none">
        {lanterns[key]?.map(([x,y,rx,ry],i) => (
          <use key={i} href="#paper-lantern" transform={`translate(${x} ${y}) scale(${rx / 10} ${ry / 7})`} />
        ))}
      </svg>
    </span>
  );
});

export function NightFilters() {
  return (
    <svg width="0" height="0" aria-hidden="true" style={{ position: 'absolute' }}>
      <defs>
        <filter id="warm-stone" colorInterpolationFilters="sRGB" x="0" y="0" width="100%" height="100%">
          {/* Suppress spill on blue sky and limit glare on pale plaster. */}
          <feColorMatrix values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  3 0 -5 0 2.05" />
          <feComponentTransfer>
            <feFuncR type="gamma" amplitude="1.34" exponent=".72" offset="0" />
            <feFuncG type="gamma" amplitude="1.01" exponent=".79" offset="0" />
            <feFuncB type="gamma" amplitude=".53" exponent=".89" offset="0" />
          </feComponentTransfer>
        </filter>
        <radialGradient id="lantern-spill">
          <stop stopColor="#ffa434" stopOpacity=".45"/><stop offset=".35" stopColor="#ff682a" stopOpacity=".19"/><stop offset="1" stopColor="#ff4514" stopOpacity="0"/>
        </radialGradient>
        <radialGradient id="lantern-heart" cx="46%" cy="58%" r="50%">
          <stop stopColor="#ffbf45" stopOpacity=".86" />
          <stop offset=".52" stopColor="#ff4b09" stopOpacity=".7" />
          <stop offset="1" stopColor="#ef2800" stopOpacity=".07" />
        </radialGradient>
        <g id="paper-lantern">
          <ellipse rx="22" ry="19" cy="3" fill="url(#lantern-spill)" />
          <ellipse rx="10" ry="7" fill="url(#lantern-heart)" />
          <path d="M-6 -5 Q-12 0 -6 5 M6 -5 Q12 0 6 5 M0 -6.5 V6.5 M-2 -6.5 Q-5 0 -2 6.5 M2 -6.5 Q5 0 2 6.5 M-4 -6 Q-10 0 -4 6 M4 -6 Q10 0 4 6"
            fill="none" stroke="#ffbb57" strokeWidth=".33" opacity=".88" />
          <path d="M-2.7 -6.6 H2.7 M-2.7 6.6 H2.7 M0 7 V11" stroke="#efa22e" strokeWidth=".68" opacity=".75" />
        </g>
        <filter id="moonlight" colorInterpolationFilters="sRGB" x="0" y="0" width="100%" height="100%">
          {/* Blue shadows and moonlit highlights. Recover red lanterns from the red-green difference. */}
          <feColorMatrix values=".25 .09 .045 0 .005  .07 .325 .10 0 .018  .055 .18 .395 0 .055  0 0 0 1 0" />
          {/* Enhance fine edges before adding warm light so the glow has no sharpening halos. */}
          <feConvolveMatrix order="3" kernelMatrix="0 -1 0 -1 11 -1 0 -1 0" divisor="7" preserveAlpha="true" result="blue" />
          <feColorMatrix in="SourceGraphic" values="1.34 -1.14 -.2 0 -.065  .46 -.34 -.12 0 -.04  .18 -.14 -.04 0 0  0 0 0 1 0" result="amber" />
          <feBlend in="blue" in2="amber" mode="screen" />
        </filter>
        <filter id="candlelight" colorInterpolationFilters="sRGB">
          <feColorMatrix values="1.12 0 0 0 -.012  0 1 0 0 -.008  0 0 .88 0 .012  0 0 0 1 0" />
          <feConvolveMatrix order="3" kernelMatrix="0 -1 0 -1 16 -1 0 -1 0" divisor="12" preserveAlpha="true" />
        </filter>
      </defs>
    </svg>
  );
}
