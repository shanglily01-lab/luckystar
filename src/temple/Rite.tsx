import { PrayerPicker } from './PrayerPicker';
import { hallOf, entryLabel, type HallId } from './catalog';
import { PaperWind, PAPER_MS } from './PaperWind';
import { PaperFurnace } from './Vessels';
import { bowInterval, IncenseStage, type IncenseStep } from './IncenseStage';
import { NightLights } from './NightLights';
import type { Memorial } from './records';
import './paper.css';
import { imageUrl, sceneImage } from './images';
import { useLayoutEffect,useEffect, useRef, useState } from 'react';
import { visitorPoses, type VisitorLook } from './visitor';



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
    <span className={chars.length > 3 ? 'plaque long' : 'plaque'} data-count={chars.length}>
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
  const voice = useVoicePrayer(onChange);
  return (
    <div className="rite-prayer">
      <p className="rite-prayer-label">{hint}</p>
      <p className="rite-prayer-text">{prayer || '静心默祷。'}</p>
      <div className="rite-prayer-acts">
        {hallId && <PrayerPicker id={hallId} value={prayer} onPick={onChange} disabled={voice.listening} />}
        {voice.supported && (
          <button className={voice.listening ? 'rite-act is-listen' : 'rite-act'} type="button" onClick={voice.toggle}>
            {voice.listening ? '结束录音' : '语音录入'}
          </button>
        )}
      </div>
      {!voice.supported && <p className="hint">可手动修改，或用输入法麦克风语音录入。</p>}
      {voice.voiceError && <p role="status" className="hint">{voice.voiceError}</p>}
      <label className="field">
        <span>{label}</span>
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
    <dialog className="tower-prayer" ref={modal} onCancel={onLeave} aria-label="塔外祈福">
      <button type="button" className="tower-close" aria-label="退出祈福" onClick={onLeave}>×</button>
      <p className="rite-step">塔外祈福</p>
      {poses ? <VisitorPose src={poses.bow} caption="双手合十，向延寿塔祈福" /> : null}
      {done ? (
        <div>
          <p>双手合十，祈福已毕。塔外不持香。</p>
          <button className="rite-act" type="button" onClick={onLeave}>礼毕，回到塔前</button>
        </div>
      ) : (
        <>
          <PrayerField hallId="tower" prayer={prayer} onChange={setPrayer} hint="塔前合掌，追思故亲，亦可为在世亲友祈福。"/>
          <button className="rite-act" type="button" onClick={() => setDone(true)}>合十祈福</button>
        </>
      )}
    </dialog>
  );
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
  const titles = {
    take:'请香', light:'双手拈香', lighting:'点香', hold:'举香齐眉',
    bowing:'第' + ['一','二','三'][bow] + '拜 · 至心礼敬',
    still:'已礼 ' + bow + ' 拜 · ' + seconds + ' 秒后再拜',
    insert:'三拜已毕', inserting:'三香入炉', done:'上香礼毕',
  };

  const locked=step!=='take'&&!viewingBurn&&!localError;
  useLayoutEffect(()=>{
    if(!locked)return;
    const navigation=document.querySelectorAll<HTMLElement>('.app.is-temple .topbar :is(a,button):not(.sound-switch):not([inert])');
    navigation.forEach(el=>{el.inert=true});
    return ()=>navigation.forEach(el=>{el.inert=false});
  },[locked]);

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
            <button className="ways-hit" type="button" onClick={onWays}>快速到达</button>}
          <IncenseStage step={step} visitor={visitor} sandal={kind === 'sandal'}
            spent={burn === 'spent'} onComplete={advance} onCountdown={setSeconds} />
        </div>
      </div>
      <div className="rite-hud" key={step === 'take' ? 'prepare' : 'ceremony'}>
        <div className="incense-title">
          <p className="rite-step" role="status">{hallName}<span className="incense-status">{titles[step]}</span></p>
          {(step === 'take' || localError) &&
            <button className="rite-leave" type="button" onClick={onLeave}>返回</button>}
        </div>
        {step === 'take' && (blocked ? <>
          <p>{!washed ? '请先往山门净手，再行拈香。' : '背包暂无香品，可在此请香。'}</p>
          <button className="rite-act" type="button" onClick={!washed ? onNeedWash : onNeedShop}>
            {!washed ? '往山门净手' : '请取香品'}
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
                <span>请{id === 'incense' ? '清香' : '檀香'} · 余{count}炉</span>
              </button>;
            })}
          </div>
        </>)}
        {step !== 'take' && step !== 'done' && !localError &&
          <p className="rite-prayer-text">{prayer.trim() || '静心默祷'}</p>}
        {localError && <p role="alert">{localError}</p>}
        {step === 'done' && <>
          <p>{burn === 'spent' ? '炉中香已焚净。' : '三支香已安放炉中。'}可由侧门{entryLabel(hallId)}礼敬。</p>
          {viewingBurn && <button className="rite-act" type="button" onClick={onLeave}>返回殿院</button>}
        </>}
      </div>
    </div>
  );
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
  const [phase, setPhase] = useState<'write'|'review'|'pending'|'burning'|'done'>('write');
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

  useEffect(() => {
    if (!burning) return;
    const timer = window.setTimeout(()=>setPhase('done'), PAPER_MS);
    return () => window.clearTimeout(timer);
  }, [burning]);

  async function burn() {
    if (phase !== 'review' || submitting.current || blocked) return;
    submitting.current = true;
    setError('');
    setPhase('pending');
    try {
      await onUse('paper');
    } catch (reason) {
      submitting.current = false;
      setError(reason instanceof Error ? reason.message : '焚化未成，请稍后重试。');
      setPhase('review');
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
    <div className="rite-hud">
      <p className="rite-step">{hallName} · 化宝炉</p>
      <div className="paper-track" aria-label="焚化次第">
        {['书愿','核对','焚化','礼成'].map((label,i)=><span key={label} aria-current={i===({write:0,review:1,pending:1,burning:2,done:3})[phase]?'step':undefined}>{label}</span>)}
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      {phase==='write' && <>
        <p className="hint">焚化纸钱属民间习俗，随愿参与。礼佛无需焚纸。</p>
        {blocked ? <>
          <p>{!washed ? '请先往山门净手。' : '背包暂无纸钱，可在此请取。'}</p>
          <button className="rite-act" onClick={!washed ? onNeedWash : onNeedShop}>{!washed?'往山门净手':'请取纸钱'}</button>
        </> : <>
          {memorials.length > 0 && <label>追思对象
            <select value={recipient} onChange={e=>{
              const id = e.target.value;
              setRecipient(id);
            }}>
              <option value="">历代先亡</option>
              {memorials.map(m=><option key={m.id} value={m.id}>{m.relation} · {m.name}</option>)}
            </select>
          </label>}
          <PrayerField key={recipient} prayer={wish} onChange={setWish} hint="敬书愿文，亦可默祷。" />
          <button className="rite-act" onClick={()=>setPhase('review')}>核对愿文</button>
        </>}
      </>}
      {phase==='review' && <>
        {blocked ? <button className="rite-act" onClick={onNeedShop}>请取纸钱</button> : <>
          <p>{subject}</p>
          <blockquote>{wish.trim() || '一心默祷'}</blockquote>
          <p className="hint">背包尚有 {paperCount} 把。确认焚化用一把，不另扣金币。</p>
          <button className="rite-act" onClick={burn}>确认焚化 · 纸钱一把</button>
        </>}
        <button className="rite-leave" onClick={()=>{setError('');setPhase('write')}}>修改愿文</button>
      </>}
      {(phase==='write' || phase==='review') && <button className="rite-leave" onClick={()=>onLeave(recipient)}>{leave}</button>}
      {phase==='pending' && <p role="status">正在核验纸钱，请稍候…</p>}
      {burning && <>
        <p role="status">纸帛随风入炉，静心默祷。</p>
        <blockquote>{wish.trim() || '愿离苦得乐，诸缘和合。'}</blockquote>
        <div className="paper-progress" style={{animationDuration:PAPER_MS+"ms"}} aria-hidden="true" />
      </>}
      {phase==='done' && <>
        <p role="status">{subject} · 焚化礼成</p>
        <blockquote>{wish.trim() || '一心默祷'}</blockquote>
        <p className="hint">愿以此善念，回向一切有情。</p>
        <button className="rite-act" onClick={()=>onLeave(recipient)}>{leave}</button>
      </>}
    </div>
  </div>;
}
