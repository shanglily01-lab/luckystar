import {useAmbience} from './HallSound';
import { useEffect, useRef } from 'react';

// All distances use the furnace SVG's 400 × 552 coordinates.
const gusts = [
  { start: 0,    lift: 290, turn:  .45, duration: 1750 },
  { start: 890,  lift: 195, turn: -.78, duration: 1590 },
  { start: 1740, lift: 330, turn:  .84, duration: 1910 },
  { start: 2850, lift: 234, turn: -.38, duration: 1700 },
  { start: 3800, lift: 275, turn:  .62, duration: 1800 },
];
export const paperArrivals = gusts.map(g => g.start + g.duration);
export const PAPER_MS = Math.max(...paperArrivals) + 850;
const clamp = (v:number) => Math.min(1, Math.max(0,v));
const smooth = (v:number) => clamp(v)**2 * (3 - 2*clamp(v));
const { PI, sin, cos } = Math;

function paperTexture() {
  const sheet = document.createElement('canvas');
  sheet.width = 360;
  sheet.height = 216;
  const c = sheet.getContext('2d')!;
  const wash = c.createLinearGradient(0,0,320,216);
  wash.addColorStop(0,'#cc9148');
  wash.addColorStop(.4,'#f8e3ab');
  wash.addColorStop(1,'#e3b560');
  c.fillStyle = wash;
  c.fillRect(0,0,360,216);
  c.strokeStyle = '#995118';
  c.lineWidth = 3;
  for (const n of [9,16]) c.strokeRect(n,n,360-2*n,216-2*n);
  for (const x of [28,332]) for (const y of [28,188]) c.strokeRect(x-12,y-12,24,24);
  const foil = c.createLinearGradient(110,50,240,175);
  ['#8f5013','#ffd354','#fff6a4','#b7650b','#fbd056'].forEach((v,i)=>foil.addColorStop(i/4,v));
  c.fillStyle = foil;
  c.fillRect(105,40,150,136);
  c.strokeRect(105,40,150,136);
  for (const x of [62,180,298]) {
    const r = x===180 ? 52 : 25;
    c.beginPath();
    c.arc(x,108,r,0,PI*2);
    c.stroke();
    c.strokeRect(x-r*.34,108-r*.34,r*.68,r*.68);
  }
  for (let i=0;i<2200;i++) {
    c.fillStyle = i%2 ? '#62310920' : '#fffbdb44';
    c.fillRect(i*137.133%360, (i*i*13.49)%216, i%6+1,1);
  }
  return sheet;
}

// Integrate the sheet's changing tangent along its length so a gust lifts
// the leading edge first and the trailing edge follows without stretching.
function drawSheet(c:CanvasRenderingContext2D, paper:HTMLCanvasElement, i:number, age:number, reach:number) {
  const { duration, lift, turn } = gusts[i];
  const t = clamp(age/duration);
  const arc = sin(PI*t);
  const pull = smooth((t-.66)/.34);
  const burn = clamp((age-duration)/465);
  const wind = t*PI*3 + i*1.83;
  const x = 200 + reach*(1-smooth(t)) + arc*38*sin(wind) + (i-2)*4*(1-t);
  const y = 490 - 184*smooth(t) - lift*arc + 43*arc*sin(1.45*wind) + (i-2)*5*(1-t);
  const width = 166 - 56*smooth(t);
  const pitch = 1.02*(1-t) + turn*arc*2.15 + arc*.74*sin(wind);
  const roll = -.17 + .19*t + arc*(turn + .55*cos(wind)) + (i-2)*.045*(1-t);
  const curl = arc*.78 + .075;
  c.save();
  c.translate(x,y);
  c.rotate(roll);
  const strips = 24;
  const length = width/strips;
  let sx = -width*.5, sy = 0;
  for (let j=0;j<strips;j++) {
    const u = (j+.5)/strips;
    const bend = curl*sin(wind*2 - u*5.5);
    const dx = length*cos(bend);
    const dy = length*sin(bend);
    const height = width*.60*cos(pitch + bend*.42);
    const char = burn*1.36 - u*.30 + .06*sin(j*4.55);
    if (char<1 && Math.abs(height)>.5) {
      c.save();
      c.translate(sx,sy);
      c.transform(1,dy/dx,0,Math.sign(height),0,0);
      const h = Math.abs(height);
      if (burn>0) {
        const edge = h/2 - h*smooth(char);
        c.beginPath();
        c.rect(0,-h/2,dx+.55,edge+h/2);
        c.clip();
      }
      c.drawImage(paper,j*15,0,15,216,0,-h/2,dx+.55,h);
      c.fillStyle = 'rgba(68,26,5,'+(.07+.28*Math.abs(sin(bend)))+')';
      c.fillRect(0,-h/2,dx+.55,h);
      if (pull>0) {
        c.fillStyle = 'rgba(255,133,11,'+(.38*pull)+')';
        c.fillRect(0,-h/2,dx+.55,h);
      }
      if (burn>0 && char>0) {
        const edge = h/2 - h*smooth(char);
        c.fillStyle = '#823007ba';
        c.fillRect(0,edge-9,dx+.55,9);
        c.fillStyle = '#ffbe30';
        c.fillRect(0,edge-4,dx+.55,4);
      }
      c.restore();
    }
    sx+=dx;
    sy+=dy;
  }
  c.restore();
}

function ignite(c:CanvasRenderingContext2D, age:number, seed:number) {
  const p = clamp(age/840);
  if (p<=0 || p>=1) return;
  c.save();
  c.globalCompositeOperation = 'lighter';
  const light = c.createRadialGradient(200,304,0,200,304,95);
  light.addColorStop(0,'#ffb847');
  light.addColorStop(1,'#e8470000');
  c.globalAlpha = sin(PI*p)*.8;
  c.fillStyle = light;
  c.fillRect(105,209,190,190);
  for (let n=0;n<14;n++) {
    const f = clamp((p-n*.016)*1.35);
    c.globalAlpha = sin(PI*f);
    c.fillStyle = n%2 ? '#ffb940' : '#ff7522';
    const x = 200 + sin(n*47+seed)*40 - f*62 + 15*sin(8*f+n);
    const y = 320 - f*(80+(n*37)%127);
    c.beginPath();
    c.ellipse(x,y,1+n%2,2+n%4,Math.sin(f*9+n),0,2*PI);
    c.fill();
    if(n%3===0){
      c.globalAlpha=.32*sin(PI*f);
      c.fillStyle='#8a624b';
      c.beginPath();c.arc(x-f*35,y-f*72,1+f*7,0,2*PI);c.fill();
    }
  }
  c.restore();
}

export function PaperWind() {
  useAmbience('fire');
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(()=>{
    const canvas = ref.current!;
    const c = canvas.getContext('2d');
    if (!c || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const paper = paperTexture();
    let reach = 340;
    const resize = () => {
      const scale = Math.min(1.6, devicePixelRatio*canvas.clientWidth/1200);
      canvas.width = Math.round(1200*scale);
      canvas.height = Math.round(720*scale);
      c.setTransform(scale,0,0,scale,400*scale,130*scale);
      reach = Math.max(130,Math.min(388,innerWidth*600/canvas.clientWidth - 112));
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    const start = performance.now();
    let frame = 0;
    const paint = (now:number) => {
      const elapsed = now-start;
      c.clearRect(-400,-130,1200,720);
      for (let i=gusts.length-1;i>=0;i--) {
        const age = elapsed-gusts[i].start;
        const inside = age-gusts[i].duration;
        if (inside<465) drawSheet(c,paper,i,age,reach);
        ignite(c,inside,i);
      }
      if (elapsed<PAPER_MS) frame=requestAnimationFrame(paint);
    };
    frame=requestAnimationFrame(paint);
    return ()=>{observer.disconnect();cancelAnimationFrame(frame)};
  },[]);
  return <canvas className="paper-wind" ref={ref} />;
}
