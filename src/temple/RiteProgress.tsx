import {useTranslate} from '../language';
import {useLayoutEffect, useState} from 'react';
import './riteProgress.css';

type Caption = string | ((elapsed:number)=>string);
type Props = {
  label:string;
  title:Caption;
  hint:Caption;
  stages:string[];
  current:number|((elapsed:number)=>number);
  start:number;
  duration:number;
  total:number;
  pauseWhenHidden?:boolean;
};

// Only the small readout refreshes. The actual ritual controls phase changes.
export function RiteProgress({label,title,hint,stages,current,start,duration,total,pauseWhenHidden=true}:Props) {
  const tr = useTranslate();
  const [elapsed,setElapsed]=useState(0);
  useLayoutEffect(()=>{
    setElapsed(0);
    if(!duration)return;
    let origin=performance.now();
    let pausedAt=document.hidden?origin:0;
    let timer=0;
    function tick(){
      const ms=Math.min(duration,performance.now()-origin);
      setElapsed(ms);
      if(ms>=duration)clearInterval(timer);
    }
    function visibility(){
      if(document.hidden){
        pausedAt=performance.now();
        clearInterval(timer);
      }else{
        if(pauseWhenHidden)origin+=performance.now()-pausedAt;
        timer=window.setInterval(tick,100);
        tick();
      }
    }
    if(!document.hidden)timer=window.setInterval(tick,100);
    document.addEventListener('visibilitychange',visibility);
    return ()=>{clearInterval(timer);document.removeEventListener('visibilitychange',visibility)};
  },[start,duration,pauseWhenHidden]);
  const stage=typeof current==='function'?current(elapsed):current;
  const finished=start===total;
  const percent=finished?100:Math.min(99,Math.floor((start+Math.min(duration,elapsed))*100/total));
  const text=typeof title==='function'?title(elapsed):title;
  const detail=typeof hint==='function'?hint(elapsed):hint;
  return <div className="rite-meter">
    <div className="meter-heading">
      <strong role="status">{tr(text)}</strong>
      <b aria-hidden="true">{percent}<small>%</small></b>
    </div>
    <div className="meter-track" role="progressbar" aria-label={tr(label)} aria-valuenow={percent}
      aria-valuetext={tr(text)+'，'+percent+'%'}>
      <i style={{transform:'scaleX('+percent/100+')'}}/>
    </div>
    <ol>{stages.map((name,i)=><li key={name} aria-current={i===stage?'step':undefined}
      data-past={i<stage}>{tr(name)}</li>)}</ol>
    <div className="meter-hint">{tr(detail)}</div>
  </div>;
}

export const bows=['第一拜','第二拜','第三拜'];
export function bowHint(fraction:number,standing=false){
  if(fraction<(standing?.39:.425))return standing?'双手持香，俯身行礼':'合掌俯身，至心顶礼';
  if(fraction<(standing?.625:.59))return '静心默祷';
  return standing?'缓缓起身，举香齐眉':'缓缓直身，合掌端坐';
}
