import { memo, useId } from 'react';
import { imageUrl, mobileAssets } from './images';
import './vessels.css';

type Burn = 'none' | 'lit' | 'spent';

// Fixed rows keep the same sticks in the ash when the scene re-renders.
// Draw the visitor’s three offerings in the front row.
const incense = Array.from({ length: 43 }, (_, i) => {
  const x = 74 + (i * 113) % 331;
  const y = 119 + (i * 17) % 32;
  const top = y - 117 - ((i * 89) % 169);
  const tip = x + (x - 240) * .17 + (i * 37) % 43 - 21;
  return { x, y, top, tip };
}).sort((a, b) => a.y - b.y);

export const Censer = memo(function Censer({ burn, count=1 }: { count?:number; burn?: Burn }) {
  const id = useId();
  const offerings = burn === 'lit' || burn === 'spent'
    ? Array.from({length:Math.min(5,count)*3},(_,i)=>{
      const x=168+i%3*72+Math.floor(i/3)*13;
      return {x,y:153-Math.floor(i/3)*4,tip:x,top:burn==='lit'?-244+Math.floor(i/3)*22:112};
    }) : [];
  return (
    <svg className="bronze-vessel censer" viewBox="0 0 480 570" aria-hidden="true">
      <defs>
        <linearGradient id={id+'-bronze'}>
          <stop stopColor="#271e18"/><stop offset=".25" stopColor="#6c5031"/>
          <stop offset=".55" stopColor="#39291b"/><stop offset="1" stopColor="#201a15"/>
        </linearGradient>
        <radialGradient id={id+'-ember'}>
          <stop stopColor="#fff8bd"/><stop offset=".22" stopColor="#ff6b17"/>
          <stop offset="1" stopColor="#fa3000" stopOpacity="0"/>
        </radialGradient>
        <linearGradient id={id+'-mist'} x2="0" y2="1">
          <stop stopColor="#dfe7f4" stopOpacity="0"/><stop offset=".65" stopColor="#eee8dd" stopOpacity=".46"/>
          <stop offset="1" stopColor="#fff6e8" stopOpacity=".18"/>
        </linearGradient>
      </defs>
      <ellipse cx="240" cy="526" rx="212" ry="35" fill="#130c08" opacity=".7" className="vessel-shadow"/>
      <g fill={`url(#${id}-bronze)`}>
        <path d="M31 146 Q26 305 95 341 Q232 407 385 341 Q453 301 449 146Z"/>
        <path d="M81 317 L145 333 L136 484 H94Z M335 333 L399 317 L386 484 H344Z M196 355 H284 L265 550 H215Z"/>
      </g>
      <image width="480" height="570" href={imageUrl('/temple/censer.png?v=11',mobileAssets()?384:0)} className="cast-metal"/>
      <ellipse cx="240" cy="134" rx="182" ry="29" fill="#aa8056" opacity=".42"/>
      <path d="M30 143 Q229 194 450 143" fill="none" stroke="#f1bf71" strokeWidth="4" opacity=".83"/>
      {incense.map(({x,y}, i) => (
        <ellipse key={i} cx={x} cy={y} rx="8" ry="2.8" fill="#291a0e" opacity=".72"/>
      ))}
      {incense.concat(offerings).map(({ x,y,top,tip },i) => {
        const personal = i >= incense.length;
        const spent = personal && burn === 'spent';
        return (
          <g key={i} strokeWidth={personal ? 10 : 7}>
            <path d={`M${x} ${y} L${tip} ${top}`} stroke={personal ? '#efbd64' : ['#965029','#d6984e','#894223','#c87937'][i%4]} />
            <path d={`M${x} ${y} l${(tip-x)*.28} ${(top-y)*.28}`} stroke={spent ? '#4c3830' : personal ? '#dc371a' : '#942914'} />
            {!spent && <>
              <circle cx={tip} cy={top} r={personal ? 29 : 15} fill={`url(#${id}-ember)`} />
              <circle cx={tip} cy={top} r={personal ? 6 : 3.4} fill="#fff3a5"/>
            </>}
          </g>
        );
      })}
      <g fill="none" stroke={`url(#${id}-mist)`} strokeLinecap="round">
        {incense.filter((_,i) => i%6===0).map(({tip,top},i) => (
          <g key={i} transform={`translate(${tip} ${top}) scale(${i%3 ? -1 : 1} ${.64+(i*7%5)/10})`}>
            <path className="rising-mist" style={{animationDelay: -i*1.31+'s', animationDuration: 4+i*.44+'s'}}
              strokeWidth={11+i*2} d={`M0 0 C-35 -100 ${28+i*8} -146 22 -244 S${-97+i*16} -397 59 -536`}/>
          </g>
        ))}
      </g>
    </svg>
  );
});

export function PaperFurnace() {
  const id = useId();
  return (
    <svg className="bronze-vessel furnace" viewBox="0 0 400 552" aria-hidden="true">
      <defs>
        <linearGradient id={id+'-fire'} x2="0" y2="1">
          <stop stopColor="#cd2200" stopOpacity=".12"/>
          <stop offset=".6" stopColor="#ff7806"/>
          <stop offset="1" stopColor="#fff2a4"/>
        </linearGradient>
        <radialGradient id={id}>
          <stop stopColor="#ffbc39"/><stop offset=".45" stopColor="#fc5e09" stopOpacity=".78"/>
          <stop offset="1" stopColor="#fe5100" stopOpacity="0"/>
        </radialGradient>
      </defs>
      <ellipse className="vessel-shadow" cx="200" cy="514" rx="182" ry="32" fill="#160d08" opacity=".55"/>
      <path fill="#38291e" d="M28 163 H372 L386 288 L371 398 L333 436 L316 505 H288 L285 436 H239 L220 544 H180 L161 436 H115 L112 505 H84 L67 436 L29 398 L14 288Z"/>
      <path fill="#231b15" d="M18 68 L117 61 L153 22 H247 L283 61 L382 68 L340 92 V160 H60 V92Z"/>
      <circle cx="200" cy="298" r="76" fill="#190c08"/>
      <image width="400" height="552" href={imageUrl('/temple/burner.png?v=3',mobileAssets()?384:0)} className="cast-metal"/>
      <path stroke="#c09350" strokeWidth="3" fill="none" d="M22 157 H378 M32 399 L115 419 H285 L368 399"/>
      <circle cx="200" cy="298" r="78" stroke="#bb894b" strokeWidth="4" fill="none"/>
      <circle cx="200" cy="314" r="104" fill={`url(#${id})`} className="firelight"/>
      <g className="furnace-fire">
        <path fill={`url(#${id}-fire)`} d="M169 320 C146 281 179 292 160 254 Q179 265 186 300 C216 280 170 265 204 225 C186 267 232 264 218 303 Q243 290 238 258 Q253 280 230 320 Q204 343 169 320"/>
        <path fill="#ffed9c" d="M182 319 Q189 302 178 284 Q190 291 194 306 Q214 287 202 265 Q228 288 211 314 L226 302 Q210 347 182 319"/>
      </g>
    </svg>
  );
}
