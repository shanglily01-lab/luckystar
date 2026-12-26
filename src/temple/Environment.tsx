import {useEffect,useRef} from 'react';
import './environment.css';

export function Pond(){
  const ref=useRef<HTMLCanvasElement>(null);
  useEffect(()=>{
    const canvas=ref.current!;
    const ctx=canvas.getContext('2d');
    if(!ctx||matchMedia('(prefers-reduced-motion: reduce)').matches||document.documentElement.dataset.quality==='low')return;
    let frame=0,last=-50;
    function paint(ms:number){
      frame=requestAnimationFrame(paint);
      if(!ctx||ms-last<40)return;
      last=ms;
      const t=ms/1000;
      ctx.clearRect(0,0,600,100);
      ctx.save();
      ctx.scale(1,.46);
      for(let k=0;k<4;k++){
        const a=t*(.24+k*.032)+k*1.76;
        const x=298+Math.cos(a)*(156+18*k);
        const y=111+Math.sin(a)*(42+11*k);
        ctx.save();
        ctx.translate(x,y);ctx.rotate(Math.atan2(58*Math.cos(a),-186*Math.sin(a)));
        const tail=Math.sin(6*t+k)*5;
        ctx.fillStyle=k===1?'#e6cea0':'#e78837';
        ctx.beginPath();ctx.moveTo(17,0);ctx.bezierCurveTo(14,-9,1,-8,-14,tail*.4);
        ctx.lineTo(-28,tail-6);ctx.lineTo(-24,tail);ctx.lineTo(-28,tail+6);
        ctx.lineTo(-14,tail*.4);ctx.bezierCurveTo(0,7,14,10,17,0);ctx.fill();
        ctx.fillStyle=k%2?'#a23811':'#fff3db';
        ctx.beginPath();ctx.ellipse(7,-1,5,3,.4,0,Math.PI*2);ctx.fill();
        ctx.restore();
        const p=(t*.36+k*.25)%1;
        ctx.strokeStyle='rgba(249,244,193,'+(.5*(1-p))+')';
        ctx.lineWidth=1.5;
        ctx.beginPath();ctx.arc(155+k*88,94+Math.sin(k*9)*38,3+54*p,0,Math.PI*2);ctx.stroke();
      }
      ctx.restore();
    }
    frame=requestAnimationFrame(paint);
    return ()=>cancelAnimationFrame(frame);
  },[]);
  return <canvas aria-hidden="true" className="pond-surface" ref={ref} width={600} height={100}/>;
}

export function Breeze(){
  return <span aria-hidden="true" className="temple-breeze">
    {Array.from({length:9},(_,i)=><i key={i} style={{left:(i*47)%96+'%',animationDelay:-i*2.7+'s',animationDuration:10+i*.85+'s'}}/>)}
  </span>
}
