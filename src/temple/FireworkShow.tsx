import {useTranslate} from '../language';
import { useContext, useEffect, useRef } from 'react';
import { NightContext, NightFilters, NightLights } from './NightLights';
import { fireworkSound, SoundSwitch } from './HallSound';
import { playShow } from './fireworks';
import { panoramaSrc } from './images';
import './fireworks.css';

export function FireworkShow({onClose}:{onClose:()=>void}){
  const tr = useTranslate();
  const night=useContext(NightContext);
  const dialog=useRef<HTMLDialogElement>(null);
  const canvas=useRef<HTMLCanvasElement>(null);
  useEffect(()=>{
    const el=dialog.current!;
    el.showModal();
    const sound=fireworkSound();
    const stop=playShow(canvas.current!,sound.play,onClose);
    return ()=>{stop?.();sound.dispose();el.close()};
  },[onClose]);
  return <dialog className="firework-show" data-night="true" ref={dialog} aria-label="栖云寺烟花秀" onCancel={onClose}>
    {!night&&<NightFilters/>}
    <div className="show-hills">
      <img className="facade" src={panoramaSrc} alt="夜色中的栖云寺"/>
      <span className="tower-pearl panorama" aria-hidden="true"><i/></span>
      <NightContext.Provider value={true}><NightLights src={panoramaSrc}/></NightContext.Provider>
    </div>
    <canvas ref={canvas} aria-hidden="true"/>
    <header><span>栖云寺 · 烟花秀</span><SoundSwitch compact label="烟花音效"/>
      <button className="light-switch" type="button" onClick={onClose}>{tr('结束观赏')}</button>
    </header>
  </dialog>;
}
