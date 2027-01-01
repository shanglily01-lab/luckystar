import {useTranslate} from '../language';
import { PrayerPicker } from './PrayerPicker';
import { hallOf, entryLabel, type HallId } from './catalog';
import { PaperWind, PAPER_MS, paperArrivals } from './PaperWind';
import { PaperFurnace } from './Vessels';
import { RiteProgress, bows, bowHint } from './RiteProgress';
import { bowInterval, durations, IncenseStage, type IncenseStep } from './IncenseStage';
import { NightLights } from './NightLights';
import type { Memorial } from './records';
import './paper.css';
import { imageUrl, sceneImage } from './images';
import { useLayoutEffect,useEffect,useEffectEvent, useRef, useState } from 'react';
import { visitorPoses, type VisitorLook } from './visitor';



function useRiteLock(locked:boolean){
  useLayoutEffect(()=>{
    if(!locked)return;
    const navigation=document.querySelectorAll<HTMLElement>('.app.is-temple .topbar :is(a,button):not(.sound-switch):not([inert])');
    navigation.forEach(el=>{el.inert=true});
    return ()=>navigation.forEach(el=>{el.inert=false});
  },[locked]);
}

function usePanCenter(watch: string) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const center = () => {
      if (el.scrollWidth > el.clientWidth + 1) {
        el.scrollLeft = (el.scrollWidth - el.clientWidth) / 2;
      }
    };
    center();
    const frame = window.requestAnimationFrame(center);
    const observer = new ResizeObserver(center);
    observer.observe(el);
    if (el.firstElementChild) observer.observe(el.firstElementChild);
    window.addEventListener('resize', center);
    return () => {
      window.cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener('resize', center);
    };
  }, [watch]);
  return ref;
}

function VisitorPose({
  src,
  caption,
  lit = false,
  onClick,
  action,
}: {
  src: string;
  caption: string;
  lit?: boolean;
  onClick?: () => void;
  action?: string;
}) {
  const body = (
    <>
      <img src={imageUrl(src, 480)} alt="" />
      <figcaption>{action || caption}</figcaption>
    </>
  );
  if (!onClick) {
    return <figure className={lit ? 'visitor-pose is-lit' : 'visitor-pose'}>{body}</figure>;
  }
  return (
    <button className={lit ? 'visitor-pose is-lit is-act' : 'visitor-pose is-act'} type="button" onClick={onClick}>
      {body}
    </button>
  );
}

function RitePlaque({ text }: { text?: string }) {
  if (!text) return null;
  const chars = [...text];
  return (
    <span translate="no" lang="zh-CN" className={chars.length > 3 ? 'plaque long' : 'plaque'} data-count={chars.length}>
      <span>
        {chars.map((ch, index) => <i key={index}>{ch}</i>)}
      </span>
    </span>
  );
}

function useVoicePrayer(onText: (text: string) => void) {
  const [listening, setListening] = useState(false);
  const [voiceError, setVoiceError] = useState('');
  const [supported, setSupported] = useState(false);
  const recRef = useRef<SpeechRecognitionLike | null>(null);

  useEffect(() => {
    const Ctor = window.SpeechRecognition || window.webkitSpeechRecognition;
    setSupported(Boolean(Ctor) && window.isSecureContext);
    return () => {
      const rec = recRef.current;
      if (rec) {
        rec.onresult = rec.onend = rec.onerror = null;
        rec.stop();
      }
    };
  }, []);

  function toggle() {
    const Ctor = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Ctor) return;
    if (listening) {
      recRef.current?.stop();
      setListening(false);
      return;
    }
    setVoiceError('');
    const rec = new Ctor();
    rec.lang = 'zh-CN';
    rec.continuous = false;
    rec.interimResults = false;
    rec.onresult = (event) => {
      const last = event.results[event.results.length - 1];
      const text = last?.[0]?.transcript?.trim() ?? '';
      if (text) onText(text.slice(0, 80));
    };
    rec.onerror = () => {
      setListening(false);
      setVoiceError('语音识别未完成，请检查麦克风权限或用键盘输入。');
    };
    rec.onend = () => setListening(false);
    recRef.current = rec;
    setListening(true);
    try { rec.start(); } catch { rec.onerror(); }
  }

  return { listening, supported, toggle, voiceError };
}

export function PrayerField({
  hallId,
  prayer,
  onChange,
  hint,
  label = '祈愿文',
}: {
  hallId?: HallId;
  label?: string;
  prayer: string;
  onChange: (value: string) => void;
  hint: string;
}) {
  const tr = useTranslate();
  const voice = useVoicePrayer(onChange);
  return (
    <div className="rite-prayer">
      <p className="rite-prayer-label">{tr(hint)}</p>
      <p className="rite-prayer-text">{prayer || '静心默祷。'}</p>
      <div className="rite-prayer-acts">
        {hallId && <PrayerPicker id={hallId} value={prayer} onPick={onChange} disabled={voice.listening} />}
        {voice.supported && (
          <button className={voice.listening ? 'rite-act is-listen' : 'rite-act'} type="button" onClick={voice.toggle}>
            {tr(voice.listening ? '结束录音' : '语音录入')}
          </button>
        )}
      </div>
      {!voice.supported && <p className="hint">可手动修改，或用输入法麦克风语音录入。</p>}
      {voice.voiceError && <p role="status" className="hint">{voice.voiceError}</p>}
      <label className="field">
        <span>{tr(label)}</span>
        <textarea rows={2} maxLength={80} value={prayer} onChange={(event) => onChange(event.target.value)} />
      </label>
    </div>
  );
}

export function TowerPrayer({
  visitor,
  onLeave,
}: {
  visitor: VisitorLook | null;
  onLeave: () => void;
}) {
  const tr = useTranslate();
  const modal = useRef<HTMLDialogElement>(null);
  useEffect(()=>{
    const el=modal.current!;
    el.showModal();
    return ()=>el.close();
  },[]);
  const poses = visitor ? visitorPoses(visitor) : null;
  const [done, setDone] = useState(false);
  const [prayer, setPrayer] = useState(hallOf('tower').prayer);
  return (
    <dialog className="tower-prayer" ref={modal} onCancel={onLeave} aria-label={tr('塔外祈福')}>
      <button type="button" className="tower-close" aria-label={tr('退出祈福')} onClick={onLeave}>×</button>
      <p className="rite-step">塔外祈福</p>
      {poses ? <VisitorPose src={poses.bow} caption="双手合十，向延寿塔祈福" /> : null}
      {done ? (
        <div>
          <p>双手合十，祈福已毕。塔外不持香。</p>
          <button className="rite-act" type="button" onClick={onLeave}>{tr('礼毕，回到塔前')}</button>
        </div>
      ) : (
        <>
          <PrayerField hallId="tower" prayer={prayer} onChange={setPrayer} hint="塔前合掌，追思故亲，亦可为在世亲友祈福。"/>
          <button className="rite-act" type="button" onClick={() => setDone(true)}>{tr('合十祈福')}</button>
        </>
      )}
    </dialog>
  );
}

const incenseSteps = ['light','lighting','hold','bowing','still','bowing','still','bowing','insert','inserting'] as const;
const incenseTotal=incenseSteps.reduce((ms,key)=>ms+durations[key],0);
function IncenseProgress({step,bow,seconds}:{step:Exclude<IncenseStep,'take'>;bow:number;seconds:number}){
  const index=step==='done'?incenseSteps.length:step==='bowing'?3+bow*2:step==='still'?2+bow*2:incenseSteps.indexOf(step);
  const start=incenseSteps.slice(0,index).reduce((ms,key)=>ms+durations[key],0);
  const titles={
    light:'双手拈香',lighting:'点燃三香',hold:'举香齐眉',bowing:bows[bow],still:bows[bow-1]+'已毕',
    insert:'三拜已毕',inserting:'三香入炉',done:'上香礼毕',
  };
  const hints={
    light:'摄心静意，恭敬拈香',lighting:'点燃香火，静心发愿',hold:'即将开始第一拜',
    bowing:(ms:number)=>bowHint(ms/durations.bowing,true),
    still:seconds+' 秒后行'+bows[bow],insert:'即将奉香入炉',inserting:'恭敬安奉，请稍候',done:'礼毕，即将返回殿院',
  };
  return <RiteProgress label="上香进度" title={titles[step]} hint={hints[step]}
    stages={['点香','三拜','入炉','礼毕']} current={index<3?0:index<8?1:index<10?2:3}
    start={start} duration={step==='done'?0:durations[step]} total={incenseTotal}/>;
}

export function YardRite({
  visitor,
  hallId,
  hallName,
  plaque,
  cover,
  prayer: defaultPrayer,
  washed,
  already,
  burn,
  preferred,
  incenseCount,
  sandalCount,
  onNeedWash,
  onNeedShop,
  onUse,
  onDone,
  onLeave,
  onWays,
}: {
  visitor: VisitorLook | null;
  hallId: HallId;
  hallName: string;
  plaque?: string;
  cover: string;
  prayer: string;
  washed: boolean;
  already: boolean;
  burn: 'none' | 'lit' | 'spent';
  preferred?: string;
  incenseCount: number;
  sandalCount: number;
  onNeedWash: () => void;
  onNeedShop: () => void;
  onUse: (id: string) => Promise<void>;
  onDone: (incense: string, wish: string) => void;
  onLeave: () => void;
  onWays?: () => void;
}) {
  const tr = useTranslate();
  const [viewingBurn] = useState(already);
  const [step, setStep] = useState<IncenseStep>(already ? 'done' : 'take');
  const [kind, setKind] = useState<'incense'|'sandal'>('incense');
  const [prayer, setPrayer] = useState(defaultPrayer);
  const [bow, setBow] = useState(0);
  const [seconds, setSeconds] = useState(bowInterval);
  const [localError, setLocalError] = useState('');
  const inserting = useRef(false);
  const label = kind === 'sandal' ? '檀香' : '清香';
  const suggested = sandalCount && (preferred==='sandal' || !incenseCount) ? 'sandal' : 'incense';
  const blocked = !washed || (!incenseCount && !sandalCount);
  const panRef = usePanCenter(hallId + ':' + step);
  const locked=step!=='take'&&!viewingBurn&&!localError;
  useRiteLock(locked);

  function begin(id: 'incense'|'sandal') {
    if (step !== 'take' || blocked) return;
    setKind(id);
    setStep('light');
  }

  async function advance() {
    switch (step) {
      case 'light': return setStep('lighting');
      case 'lighting': return setStep('hold');
      case 'hold': case 'still': return setStep('bowing');
      case 'bowing':
        setBow(bow + 1);
        setSeconds(bowInterval);
        return setStep(bow === 2 ? 'insert' : 'still');
      case 'insert': return setStep('inserting');
      case 'inserting':
        // Only the completed insertion consumes a single bundle.
        if (inserting.current || bow !== 3 || already) return;
        inserting.current = true;
        try {
          await onUse(kind);
        } catch (reason) {
          setLocalError(reason instanceof Error ? reason.message : '未收到上香回执，请核对背包。');
          return;
        }
        setStep('done');
        onDone(label, prayer.trim());
        return;
      case 'done':
        if (inserting.current) onLeave();
    }
  }

  return (
    <div className="rite-scene incense-rite" data-step={step}>
      <div className="rite-pan" ref={panRef}>
        <div className={'rite-view scene scene-'+hallId}>
          <div className="incense-courtyard">
            <img className="rite-bg" {...sceneImage(cover)} alt={hallName} />
            <NightLights src={cover} />
            <RitePlaque text={plaque} />
          </div>
          {onWays && (step === 'take' || viewingBurn) &&
            <button className="ways-hit" type="button" onClick={onWays}>{tr('寺院地图')}</button>}
          <IncenseStage step={step} visitor={visitor} sandal={kind === 'sandal'}
            spent={burn === 'spent'} onComplete={advance} onCountdown={setSeconds} />
        </div>
      </div>
      <div className="rite-hud" key={step === 'take' ? 'prepare' : 'ceremony'}>
        <div className="incense-title">
          <p className="rite-step">{tr(hallName)} · {tr(step==='take'?'请香':viewingBurn?'上香礼毕':'上香')}</p>
          {(step === 'take' || localError) &&
            <button className="rite-leave" type="button" onClick={onLeave}>{tr('返回')}</button>}
        </div>
        {step!=='take'&&!viewingBurn&&!localError&&<IncenseProgress step={step} bow={bow} seconds={seconds}/>}
        {step === 'take' && (blocked ? <>
          <p>{!washed ? '请先往山门净手，再行拈香。' : '背包暂无香品，可在此请香。'}</p>
          <button className="rite-act" type="button" onClick={!washed ? onNeedWash : onNeedShop}>
            {tr(!washed ? '往山门净手' : '请取香品')}
          </button>
        </> : <>
          <PrayerField hallId={hallId} label="祈福词" prayer={prayer} onChange={setPrayer}
            hint={`选香后自动三拜，每拜间隔 ${bowInterval} 秒。中途不可退出，入炉耗香一炉。`} />
          <div className="incense-pick">
            {(['incense','sandal'] as const).map(id=>{
              const count = id === 'incense' ? incenseCount : sandalCount;
              return count > 0 && <button key={id} className={'incense-bundle' + (id==='sandal'?' is-sandal':'')}
                data-preferred={suggested===id} type="button" onClick={()=>begin(id)}>
                <img src={imageUrl('/temple/incense-sticks.png?v=3')} alt="" />
                <span>{tr(id === 'incense' ? '请清香' : '请檀香')} · {tr('余'+count+'炉')}</span>
              </button>;
            })}
          </div>
        </>)}
        {step !== 'take' && step !== 'done' && !localError &&
          <p className="rite-prayer-text">{prayer.trim() || '静心默祷'}</p>}
        {localError && <p role="alert">{localError}</p>}
        {step === 'done' && <>
          <p>{burn === 'spent' ? '炉中香已焚净。' : '三支香已安放炉中。'}可由侧门{entryLabel(hallId)}礼敬。</p>
          {viewingBurn && <button className="rite-act" type="button" onClick={onLeave}>{tr('返回殿院')}</button>}
        </>}
      </div>
    </div>
  );
}

function PaperProgress({done}:{done:boolean}){
  const last=Math.max(...paperArrivals);
  return <RiteProgress label="焚化进度" stages={['书愿','焚化','回向','礼成']}
    start={done?PAPER_MS:0} duration={done?0:PAPER_MS} total={PAPER_MS} pauseWhenHidden={false}
    current={done?3:ms=>ms>=last?2:1}
    title={done?'焚化礼成':ms=>ms>=last?'静心回向':'纸帛入炉'}
    hint={done?'愿以此善念，回向一切有情。':ms=>{
      const count=paperArrivals.filter(time=>ms>=time).length;
      return count===paperArrivals.length?'纸帛已尽，至心默祷':'已入炉 '+count+' / '+paperArrivals.length+' 张 · 静心默祷';
    }}/>;
}

export function PaperRite({
  hallId, hallName, plaque, cover, prayer, washed, paperCount, memorials, initialId,
  onNeedWash, onNeedShop, onUse, onDone, onLeave,
}: {
  hallId: string;
  hallName: string;
  plaque?: string;
  cover: string;
  prayer: string;
  washed: boolean;
  paperCount: number;
  memorials: Memorial[];
  initialId: string;
  onNeedWash: () => void;
  onNeedShop: () => void;
  onUse: (id: string) => Promise<void>;
  onDone: (wish: string, recipient: string) => void;
  onLeave: (recipient: string) => void;
}) {
  const tr = useTranslate();
  const [phase, setPhase] = useState<'write'|'pending'|'burning'|'done'>('write');
  const [recipient, setRecipient] = useState(initialId);
  const selected = memorials.find(item => item.id === recipient);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const wish = drafts[recipient] ?? (selected?.prayer || prayer);
  const setWish = (value: string) => setDrafts(prev=>({...prev,[recipient]:value}));
  const [error, setError] = useState('');
  const submitting = useRef(false);
  const panRef = usePanCenter(hallId);
  const burning = phase === 'burning';
  const leave = initialId ? '返回往生牌' : '返回殿院';
  const subject = selected ? '追思 · ' + selected.relation + ' ' + selected.name : hallId==='dizang' ? '追思先亡' : '祈安寄愿';
  const blocked = !washed || !paperCount;

  useRiteLock(phase!=='write');
  const returnToOrigin=useEffectEvent(()=>onLeave(recipient));
  useEffect(() => {
    if (phase==='burning') {
      const timer=window.setTimeout(()=>setPhase('done'),PAPER_MS);
      return ()=>window.clearTimeout(timer);
    }
    if (phase==='done') {
      const timer=window.setTimeout(()=>returnToOrigin(),1100);
      return ()=>window.clearTimeout(timer);
    }
  }, [phase]);

  async function burn() {
    if (phase !== 'write' || submitting.current || blocked) return;
    submitting.current = true;
    setError('');
    setPhase('pending');
    try {
      await onUse('paper');
    } catch (reason) {
      submitting.current = false;
      setError(reason instanceof Error ? reason.message : '焚化未成，请稍后重试。');
      setPhase('write');
      return;
    }
    setPhase('burning');
    try {
      onDone(wish.trim(), recipient);
    } catch {
      setError('纸钱已用，本机未能保存愿文，请勿重复焚化。');
    }
  }

  return <div className="rite-scene paper-rite">
    <div className="rite-pan" ref={panRef}>
      <div className={'rite-view scene scene-'+hallId}>
        <img className="rite-bg" {...sceneImage(cover)} alt={hallName} />
        <NightLights src={cover} />
        <RitePlaque text={plaque} />
        <div className={'paper-stove'+(burning?' is-burning':'')} aria-hidden="true">
          <PaperFurnace />
          {burning && <PaperWind />}
        </div>
      </div>
    </div>
    <div className="rite-hud" key={phase==='write'?'prepare':'ceremony'}>
      <p className="rite-step">{tr(hallName)} · {tr('化宝炉')}</p>
      {(burning||phase==='done')&&<PaperProgress done={phase==='done'}/>}
      {error && <p className="error" role="alert">{error}</p>}
      {phase==='write' && <>
        <p className="hint">焚化为民间习俗，随愿参与。</p>
        {blocked ? <>
          <p>{!washed ? '请先往山门净手。' : '背包暂无纸钱，可在此请取。'}</p>
          <button className="rite-act" onClick={!washed ? onNeedWash : onNeedShop}>{tr(!washed?'往山门净手':'请取纸钱')}</button>
        </> : <>
          {memorials.length > 0 && <label className="paper-recipient">追思对象
            <select value={recipient} onChange={e=>{
              const id = e.target.value;
              setRecipient(id);
            }}>
              <option value="">{tr('历代先亡')}</option>
              {memorials.map(m=><option key={m.id} value={m.id}>{m.relation} · {m.name}</option>)}
            </select>
          </label>}
          <PrayerField key={recipient} prayer={wish} onChange={setWish} hint="敬书愿文，亦可默祷。" />
          <p className="hint">余 {paperCount} 把纸钱 · 本次用一把，不扣金币。</p>
        </>}
        <div className="paper-actions">
          <button className="rite-leave" onClick={()=>onLeave(recipient)}>{tr(leave)}</button>
          {!blocked&&<button className="rite-act" onClick={burn}>{tr('确认焚化 · 纸钱一把')}</button>}
        </div>
      </>}
      {phase==='pending' && <p role="status">正在核验纸钱，请稍候…</p>}
      {burning && <blockquote>{wish.trim() || '一心默祷'}</blockquote>}
      {phase==='done' && <p className="hint">{subject} · 即将{leave}</p>}
    </div>
  </div>;
}
