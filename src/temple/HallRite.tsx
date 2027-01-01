import {useTranslate} from '../language';
import {Attendants} from './Attendants';
import { SoundSwitch, useHallSound } from './HallSound';
import { type CSSProperties, useEffect, useRef, useState } from 'react';
import type { Hall } from './catalog';
import type { VisitorLook } from './visitor';
import { Pilgrim, renderBow } from './Pilgrim';
import { sceneImage } from './images';
import { RiteProgress, bows, bowHint } from './RiteProgress';
import { PrayerField } from './Rite';
import './hallRite.css';

// Centres of the embroidered top faces in the uncropped 800 × 450 artwork.
type Pads = [left: number, right: number, y: number, diameter: number];
const pads: Partial<Record<Hall['id'], Pads>> = {
  maitreya: [239, 565, 384, 136],
  mahavira: [218, 582, 362, 166],
  guanyin: [300, 509, 396, 81],
  wenshu: [258, 550, 400, 126],
  wenchang: [267, 532, 390, 119],
  yaoshi: [239, 562, 363, 146],
  dizang: [276, 530, 395, 100],
  wealth: [217, 589, 367, 170],
};

const SETTLE_MS=1150;
const BOW_MS = 3000;
const GAP_MS = 2000;
type Phase = 'prepare' | 'settle' | 'bow' | 'rest' | 'rise';

export function HallRite({ hall, visitor, seat, onSeat, photo, onCancel, onDone }: {
  hall: Hall;
  visitor: VisitorLook | null;
  seat: 'left'|'right';
  onSeat: (seat:'left'|'right') => void;
  photo: string;
  onCancel: () => void;
  onDone: (wish:string) => void;
}) {
  const tr = useTranslate();
  const dialog = useRef<HTMLDialogElement>(null);
  const avatar = useRef<HTMLDivElement>(null);
  const settle=useRef<HTMLDivElement>(null);
  const [settleReady,setSettleReady]=useState(false);
  const [skip,setSkip]=useState(()=>matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [ready, setReady] = useState(false);
  const [prayer, setPrayer] = useState(hall.prayer);
  const [phase, setPhase] = useState<Phase>('prepare');
  const [round, setRound] = useState(1);
  const settleMs=skip?0:SETTLE_MS;
  const total=settleMs+3*BOW_MS+2*GAP_MS;
  const start=phase==='settle'?0:phase==='rise'?total:
    settleMs+(round-1)*(BOW_MS+GAP_MS)+(phase==='rest'?BOW_MS:0);
  useEffect(()=>{
    if(skip||settleReady)return;
    const timer=window.setTimeout(()=>setSkip(true),6500);
    return ()=>clearTimeout(timer);
  },[skip,settleReady]);
  const [seconds, setSeconds] = useState(GAP_MS/1000);
  useHallSound(phase==='bow' ? hall.id : null, true);
  const done = useRef(onDone);
  useEffect(()=>{done.current=onDone},[onDone]);

  useEffect(()=>{
    const el=dialog.current!;
    el.showModal();
    return ()=>el.close();
  },[]);

  useEffect(()=>{
    if(phase==='prepare') return;
    const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    let frame=0, timer=0, elapsed=0, start=performance.now();
    const cancel=()=>{cancelAnimationFrame(frame);window.clearTimeout(timer)};
    function advance() {
      const ms=elapsed+performance.now()-start;
      if(phase==='rest') {
        if(ms>=GAP_MS) {
          setRound(round+1);
          setPhase('bow');
          return;
        }
        setSeconds(Math.ceil((GAP_MS-ms)/1000));
        timer=window.setTimeout(advance,1000-ms%1000);
        return;
      }
      if(phase==='settle'||phase==='rise'){
        const u=Math.min(1,ms/SETTLE_MS);
        const position=u*u*(3-2*u);
        const f=Math.round(35*(phase==='settle'?position:1-position));
        settle.current!.style.backgroundPosition=(f%6)*20+'% '+Math.floor(f/6)*20+'%';
        if(u<1) frame=requestAnimationFrame(advance);
        else if(phase==='settle')setPhase('bow');
        else done.current(prayer.trim());
        return;
      }
      const progress=Math.min(1,ms/BOW_MS);
      renderBow(avatar.current!,progress,reduced);
      if(progress<1) {
        frame=requestAnimationFrame(advance);
      } else if(round===3) {
        if(skip||reduced)done.current(prayer.trim());
        else setPhase('rise');
      } else {
        setSeconds(GAP_MS/1000);
        setPhase('rest');
      }
    }
    const visibility=()=>{
      if(document.hidden) {
        cancel();
        elapsed+=performance.now()-start;
      } else {
        start=performance.now();
        advance();
      }
    };
    advance();
    document.addEventListener('visibilitychange',visibility);
    return ()=>{cancel();document.removeEventListener('visibilitychange',visibility)};
  },[phase,round]);

  const [left, right, y, diameter] = pads[hall.id] ?? pads.maitreya!;
  const placement = {
    '--seat-x': (seat === 'left' ? left : right) / 8 + '%',
    '--seat-y': y / 4.5 + '%',
    '--pad-size': diameter / 8 + '%',
  } as CSSProperties;
  return <dialog className="hall-rite" ref={dialog} aria-label="礼拜祈愿" onCancel={e=>{e.preventDefault();if(phase==='prepare')onCancel()}} data-phase={phase} data-settle={!skip}>
    <div className="bow-view" data-seat={seat}>
      <div className="bow-stage" style={placement}>
        <img {...sceneImage(photo)} className="inside" alt="" />
        <Attendants hall={hall.id} photo={photo}/>
        <div className="bow-seat">
          {!skip&&<Pilgrim ref={settle} visitor={visitor} pose="settle" seat={seat} onReady={()=>setSettleReady(true)} onError={()=>setSkip(true)} />}
          <Pilgrim ref={avatar} visitor={visitor} pose="kneel" seat={seat} onReady={()=>setReady(true)} />
        </div>
      </div>
      <header><span>{tr(hall.name)}</span>
        {phase==='prepare' && <select aria-label={tr('选择拜垫')} value={seat} onChange={e=>onSeat(e.target.value==='left'?'left':'right')}>
          <option value="left">{tr('左侧拜垫')}</option><option value="right">{tr('右侧拜垫')}</option>
        </select>}
        <SoundSwitch compact />
        {phase==='prepare' && <button type="button" onClick={onCancel} aria-label={tr('退出礼拜')}>×</button>}
      </header>
    </div>
    {phase==='prepare' ? <section className="bow-prepare">
      <h2>{tr(hall.focus)}</h2>
      <PrayerField hallId={hall.id} label="礼拜词" hint="双手合十，至心三礼，每拜间隔两秒，开始后不可中断，礼毕自动返回。" prayer={prayer} onChange={setPrayer}/>
      <button type="button" className="rite-act" disabled={!ready||(!skip&&!settleReady)} onClick={()=>setPhase(skip?'bow':'settle')}>{tr(ready&&(skip||settleReady)?'开始礼拜':'正在准备拜垫…')}</button>
    </section> : <section className="bow-caption">
      <RiteProgress label="礼拜进度" stages={['合掌',...bows,'礼成']}
        current={phase==='settle'?0:phase==='rise'?4:round}
        start={start} total={total}
        duration={phase==='settle'?SETTLE_MS:phase==='bow'?BOW_MS:phase==='rest'?GAP_MS:0}
        title={phase==='settle'?'合掌跪拜':phase==='rise'?'三拜礼成':phase==='rest'?'合掌静候':bows[round-1]}
        hint={phase==='settle'?'屈膝安坐，即将行第一拜':phase==='rise'?'合掌起身，即将返回':
          phase==='rest'?seconds+' 秒后行'+bows[round]:ms=>bowHint(ms/BOW_MS)}/>

      <p>{prayer.trim() || '一心默祷'}</p>
    </section>}
  </dialog>;
}
