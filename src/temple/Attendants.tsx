import {useTranslate} from '../language';
import { sceneImage } from './images';
import {useRef,useState,type CSSProperties} from 'react';
import type {HallId} from './catalog';
import './attendants.css';

// Atlas cells follow the original 640 × 360 composition, including the altar close-up.
type Detail=[HallId,number,number,number];
const portraits:Detail[]=[
  ["wenchang",237,122,28],
  ["wenchang",404,122,28],
  ["guanyin",262,162,19],
  ["guanyin",383,162,19],
  ["wenshu",453,154,23],
  ["dizang",196,137,28],
  ["dizang",447,138,28],
  ["maitreya",226,87,30],
  ["maitreya",415,87,30],
  ["mahavira",247,128,22],
  ["mahavira",394,128,22],
  ["yaoshi",282,96,21],
  ["yaoshi",360,96,21],
  ["wealth",384,115,34],
  ["wealth",316,104,34],
  ["wenchang",320,110,34]
];
function tile(i:number){
  return {backgroundPosition:(i%4)*100/3+'% '+Math.floor(i/4)*100/3+'%'};
}
export function Attendants({hall,photo,interactive=false}:{hall:HallId;photo:string;interactive?:boolean}){
  const tr = useTranslate();
  const dialog=useRef<HTMLDialogElement>(null);
  const [index,select]=useState(0);
  const cells=portraits.map((_,i)=>i).filter(i=>portraits[i][0]===hall);
  if(!cells.length)return null;
  const [id,x,y,size]=portraits[index];
  const width=size*1.72;
  const name=(i:number)=>i>=14?'主尊':cells.length===1?'陪侍造像':portraits[i][1]<320?'左侧陪侍':'右侧陪侍';
  return <>
    {cells.map(i=>{
      const [,cx,cy,w]=portraits[i];
      const style:CSSProperties={left:cx/6.4+'%',top:cy/3.6+'%',width:w/6.4+'%'};
      return <span key={i} className="attendant" style={style}>
        <i className="face-tile" style={tile(i)} aria-hidden="true"/>
        {interactive&&<button type="button" aria-label={tr('细看')+tr(name(i))} onClick={()=>{select(i);dialog.current?.showModal()}}/>}
      </span>
    })}
    {interactive&&<dialog className="statue-detail" ref={dialog} aria-label={tr('造像细赏')} onClick={e=>{if(e.target===dialog.current)dialog.current.close()}}>
      {id===hall&&<div className="statue-crop" style={{
        backgroundImage:'url("'+sceneImage(photo,true).src+'")',backgroundSize:64000/width+'% auto',
        backgroundPosition:(x-width/2)*100/(640-width)+'% '+(y-width/2)*100/(360-width)+'%'
      }}>
        <i className="face-tile" style={{...tile(index),width:100/1.72+'%'}} aria-hidden="true"/>
      </div>}
      <footer>{cells.map(i=><button key={i} aria-pressed={index===i} onClick={()=>select(i)}>{tr(name(i))}</button>)}
        <button onClick={()=>dialog.current?.close()}>{tr('关闭')}</button>
      </footer>
    </dialog>}
  </>;
}
