import { PaperWind, PAPER_MS } from './PaperWind';
import { PaperFurnace } from './Vessels';
import { IncenseStage, LIGHT_MS, PLACE_MS, BOW_MS, type IncenseStep } from './IncenseStage';
import { NightLights } from './NightLights';
import type { Memorial } from './records';
import './paper.css';
import { imageUrl, sceneImage } from './images';
import { useEffect, useRef, useState } from 'react';
import { visitorPoses, type VisitorLook } from './visitor';

const BOW_GAP_SECONDS = 5;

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

function useStill(active: boolean) {
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    if (!active) {
      setElapsed(0);
      return;
    }
    setElapsed(0);
    const started = Date.now();
    const timer = window.setInterval(() => {
      setElapsed(Math.floor((Date.now() - started) / 1000));
    }, 200);
    return () => window.clearInterval(timer);
  }, [active]);
  return elapsed;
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
  prayer,
  onChange,
  hint,
  label = '祈愿文',
}: {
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
        {voice.supported ? (
          <button className={voice.listening ? 'rite-act is-listen' : 'rite-act'} type="button" onClick={voice.toggle}>
            {voice.listening ? '结束录音' : '语音录入'}
          </button>
        ) : (
          <p className="hint">可手动修改，或用输入法麦克风语音录入。</p>
        )}
      </div>
      {voice.voiceError && <p role="status" className="hint">{voice.voiceError}</p>}
      <label className="field">
        <span>{label}</span>
        <textarea rows={2} maxLength={80} value={prayer} onChange={(event) => onChange(event.target.value)} />
      </label>
    </div>
  );
}

function RiteGate({
  title,
  hallName,
  blocked,
  blockedText,
  onEnter,
  onLeave,
  leaveLabel,
}: {
  title: string;
  hallName: string;
  blocked?: boolean;
  blockedText?: string;
  onEnter: () => void;
  onLeave: () => void;
  leaveLabel: string;
}) {
  return (
    <div className="rite-gate">
      <p className="rite-step">{title}</p>
      <h2>进入{hallName}仪式</h2>
      {blocked ? <p>{blockedText}</p> : <p>请摄心肃立，依次拈香、礼拜、入炉。</p>}
      {blocked ? (
        <button className="rite-act" type="button" onClick={onLeave}>{leaveLabel}</button>
      ) : (
        <button className="rite-act" type="button" onClick={onEnter}>进入仪式</button>
      )}
      {!blocked ? (
        <button className="rite-leave" type="button" onClick={onLeave}>返回殿院</button>
      ) : null}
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
  const poses = visitor ? visitorPoses(visitor) : null;
  const [done, setDone] = useState(false);
  return (
    <div className="rite rite-pray">
      <p className="rite-step">塔外祈福</p>
      {poses ? <VisitorPose src={poses.bow} caption="双手合十，向延寿塔祈福" /> : null}
      {done ? (
        <div className="rite-hud is-done">
          <p>双手合十，祈福已毕。塔外不持香。</p>
          <button className="rite-act" type="button" onClick={onLeave}>礼毕，回到塔前</button>
        </div>
      ) : (
        <>
          <p>塔前合掌，默念所愿。愿亲眷安泰，福慧增长。</p>
          <button className="rite-act" type="button" onClick={() => setDone(true)}>合十祈福</button>
        </>
      )}
    </div>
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
  hallId: string;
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
  const [entered, setEntered] = useState(already);
  const [step, setStep] = useState<IncenseStep>(already ? 'done' : 'take');
  const [kind, setKind] = useState(preferred === 'sandal' && sandalCount ? 'sandal' : incenseCount ? 'incense' : 'sandal');
  const [prayer, setPrayer] = useState(defaultPrayer);
  const [bow, setBow] = useState(0);
  const [localError, setLocalError] = useState('');
  const inserting = useRef(false);
  const label = kind === 'sandal' ? '檀香' : '清香';
  const elapsed = useStill(step === 'still');
  const blocked = !washed || (!incenseCount && !sandalCount);
  const blockedText = !washed ? '请先往山门净手，再行拈香。' : '背包暂无香品，请往客堂请香。';
  const leaveLabel = !washed ? '往山门净手' : '往客堂请香';
  const panRef = usePanCenter(`${hallId}:${entered}:${step}`);
  const isBowing = step === 'bowing';
  const isPlacing = step === 'insert' || step === 'inserting';

  useEffect(() => {
    if (step === 'still') {
      const nextBow = window.setTimeout(() => setStep('bowing'), BOW_GAP_SECONDS * 1000);
      return () => window.clearTimeout(nextBow);
    }
    if (step !== 'lighting' && step !== 'bowing') return;
    const timer = window.setTimeout(() => {
      if (step === 'lighting') setStep('hold');
      else {
        setBow(bow + 1);
        setStep(bow === 2 ? 'insert' : 'still');
      }
    }, step === 'lighting' ? LIGHT_MS : BOW_MS);
    return () => window.clearTimeout(timer);
  }, [step, bow]);

  const placeTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(placeTimer.current), []);

  function insertIncense() {
    if (step !== 'insert' || inserting.current || bow !== 3 || already) return;
    inserting.current = true;
    setLocalError('');
    setStep('inserting');
    placeTimer.current = window.setTimeout(async () => {
      // A bundle is one inventory item. Never charge for an individual stick.
      try {
        await onUse(kind);
      } catch (reason) {
        setLocalError(reason instanceof Error ? reason.message : '上香未成，请重试');
        setStep('insert');
        inserting.current = false;
        return;
      }
      setStep('done');
      onDone(label, prayer.trim());
    }, PLACE_MS);
  }

  return (
    <div className="rite-scene incense-rite">
      <div className="rite-pan" ref={panRef}>
        <div className={`rite-view scene scene-${hallId}${isBowing ? ' offering-bowing' : ''}`}>
          <img className="rite-bg" {...sceneImage(cover)} alt={hallName} />
          <NightLights src={cover} />
          <RitePlaque text={plaque} />
          {onWays && (!entered || step === 'take' || step === 'done') ? (
            <button className="ways-hit" type="button" onClick={onWays} aria-label="快速到达">快速到达</button>
          ) : null}
          <IncenseStage step={step} visitor={visitor} sandal={kind === 'sandal'}
            spent={burn === 'spent'} onInsert={insertIncense} />
        </div>
      </div>
        {!entered && !already ? (
          <RiteGate
            title="上香"
            hallName={hallName}
            blocked={blocked}
            blockedText={blockedText}
            onEnter={() => setEntered(true)}
            onLeave={!washed ? onNeedWash : blocked ? onNeedShop : onLeave}
            leaveLabel={leaveLabel}
          />
        ) : null}


      {entered && (
        <div className="rite-hud">
          <p className="rite-step">{hallName} · {step === 'take' ? '请香' : step === 'light' ? '点香' : step === 'lighting' ? '晃灭明火' : step === 'hold' ? '举香齐眉' : isPlacing ? '三香入炉' : step === 'done' ? '上香礼毕' : '持香礼拜'}</p>
          {localError && <p className="error">{localError}</p>}
          {step === 'take' ? (
            <div>
              <p>三支同燃，面向大殿三拜，再一同入炉。</p>
              <p className="hint">清香 {incenseCount} 炉 · 檀香 {sandalCount} 炉</p>
                <div className="incense-pick">
                  {incenseCount ? (
                    <button className="incense-bundle" type="button" onClick={() => { setKind('incense'); setStep('light'); }}>
                      <img src={imageUrl('/temple/incense-sticks.png?v=3')} alt="" />
                      <span>清香{preferred==='incense' ? ' · 已选' : ''}</span>
                    </button>
                  ) : null}
                  {sandalCount ? (
                    <button className="incense-bundle is-sandal" type="button" onClick={() => { setKind('sandal'); setStep('light'); }}>
                      <img src={imageUrl('/temple/incense-sticks.png?v=3')} alt="" />
                      <span>檀香{preferred==='sandal' ? ' · 已选' : ''}</span>
                    </button>
                  ) : null}
                </div>
              </div>
            ) : null}


          {step === 'light' && <>
            <p>双手持稳三支{label}，将香头靠近烛火。</p>
            <button className="rite-act" type="button" onClick={() => setStep('lighting')}>点香</button>
          </>}
          {step === 'lighting' && <p>轻晃香枝，待明火熄灭。</p>}
          {step === 'hold' && <>
            <PrayerField prayer={prayer} onChange={setPrayer} hint="面向大殿，持香三拜，每拜之间静候 5 秒。" />
            <button className="rite-act" type="button" onClick={() => setStep('bowing')}>开始礼拜</button>
          </>}
          {(isBowing || step === 'still') && <>
            <p className="offering-count" role="status">
              {isBowing ? `第 ${bow + 1} 拜 / 3` : `已拜 ${bow} 次 · ${Math.max(0, BOW_GAP_SECONDS - elapsed)} 秒后开始第 ${bow + 1} 拜`}
            </p>
            <p className="rite-prayer-text">{prayer.trim() || '静心默祷'}</p>
          </>}
          {isPlacing && <>
            <p>三拜已毕，双手持香，一同插入炉中。</p>
            <button className="rite-act" type="button" disabled={step==='inserting'} onClick={insertIncense}>
              {step==='inserting' ? '正在入炉…' : '三支香一同入炉'}
            </button>
          </>}
          {step === 'done' && <>
            <p>{burn === 'spent' ? '炉中香已焚净。' : '三支香已安放炉中。'}</p>
            <p className="hint">请由侧门入殿，至拜垫前礼敬。</p>
            <button className="rite-act" type="button" onClick={onLeave}>礼毕，返回殿院</button>
          </>}
        </div>
      )}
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
          <p>{!washed ? '请先往山门净手。' : '背包暂无纸钱，可往客堂请取。'}</p>
          <button className="rite-act" onClick={!washed ? onNeedWash : onNeedShop}>{!washed?'往山门净手':'往客堂请取纸钱'}</button>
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
        {blocked ? <button className="rite-act" onClick={onNeedShop}>往客堂请取纸钱</button> : <>
          <p>{subject}</p>
          <blockquote>{wish.trim() || '一心默祷'}</blockquote>
          <p className="hint">背包尚有 {paperCount} 份。确认焚化用一份，不另扣金币。</p>
          <button className="rite-act" onClick={burn}>确认焚化 · 纸钱一份</button>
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
