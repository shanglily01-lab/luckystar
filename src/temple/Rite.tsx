import { PaperFurnace } from './Vessels';
import { IncenseStage, LIGHT_MS, PLACE_MS, BOW_MS, offerings, type IncenseStep } from './IncenseStage';
import { NightLights } from './NightLights';
import { HandImage, imageUrl, sceneImage } from './images';
import { useEffect, useRef, useState } from 'react';
import { visitorPoses, type VisitorLook } from './visitor';

const STILL_MIN = 5;
const STILL_MAX = 15;
const BOW_LINES = ['这一拜，把愿放在殿前。', '这一拜，愿心里静一点。', '这一拜，三拜礼毕。'];
const KOWTOW_LINES = ['这一磕，把愿放在这里。', '这一磕，愿烦恼轻一点。', '这一磕，礼毕。'];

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

function StillMind({
  elapsed,
  readyLabel,
}: {
  elapsed: number;
  readyLabel: string;
}) {
  const ready = elapsed >= STILL_MIN;
  const full = elapsed >= STILL_MAX;
  const width = `${Math.min(100, (elapsed / STILL_MAX) * 100)}%`;
  return (
    <div className={ready ? 'still-mind is-ready' : 'still-mind'} aria-live="polite">
      <p className="still-label">静思</p>
      <p className="still-count">{Math.min(elapsed, STILL_MAX)} 秒</p>
      <div className="still-bar" aria-hidden="true"><i style={{ width }} /></div>
      <p className="hint">
        {full ? `静思已足，${readyLabel}` : ready ? `已满五秒，${readyLabel}。再静一会儿也可以。` : '先静五秒，把心安住。'}
      </p>
    </div>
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

function rhythmHint() {
  return '电脑端请用鼠标点击，手机端请轻触画面中的提示，跟着节奏完成仪式。';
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
  const [supported, setSupported] = useState(false);
  const recRef = useRef<SpeechRecognitionLike | null>(null);

  useEffect(() => {
    const Ctor = window.SpeechRecognition || window.webkitSpeechRecognition;
    setSupported(Boolean(Ctor));
    return () => {
      recRef.current?.stop();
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
    const rec = new Ctor();
    rec.lang = 'zh-CN';
    rec.continuous = false;
    rec.interimResults = true;
    rec.onresult = (event) => {
      const last = event.results[event.results.length - 1];
      const text = last?.[0]?.transcript?.trim() ?? '';
      if (text) onText(text.slice(0, 80));
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    recRef.current = rec;
    setListening(true);
    rec.start();
  }

  return { listening, supported, toggle };
}

function PrayerField({
  prayer,
  onChange,
  hint,
}: {
  prayer: string;
  onChange: (value: string) => void;
  hint: string;
}) {
  const voice = useVoicePrayer(onChange);
  return (
    <div className="rite-prayer">
      <p className="rite-prayer-label">{hint}</p>
      <p className="rite-prayer-text">{prayer || '心里默念即可。'}</p>
      <div className="rite-prayer-acts">
        {voice.supported ? (
          <button className={voice.listening ? 'rite-act is-listen' : 'rite-act'} type="button" onClick={voice.toggle}>
            {voice.listening ? '正在听你说…' : '说出祈祷'}
          </button>
        ) : (
          <p className="hint">这台设备不能语音，可以改写祈祷词。</p>
        )}
      </div>
      <label className="field">
        <span>祈祷词</span>
        <input maxLength={80} value={prayer} onChange={(event) => onChange(event.target.value)} />
      </label>
    </div>
  );
}

function RiteHands({ src, lowering }: { src: string; lowering: boolean }) {
  return (
    <div className={lowering ? 'rite-hands is-lowering' : 'rite-hands'} aria-hidden="true">
      <HandImage src={src} />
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
      {blocked ? <p>{blockedText}</p> : <p>跟着节奏完成，礼毕才能退出。</p>}
      {blocked ? (
        <button className="rite-act" type="button" onClick={onLeave}>{leaveLabel}</button>
      ) : (
        <button className="rite-act" type="button" onClick={onEnter}>进入仪式</button>
      )}
      {!blocked ? (
        <button className="rite-leave" type="button" onClick={onLeave}>先回院里</button>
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
          <p>塔外只合十祈福，不拿香。心里把愿放下。</p>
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
  const [kind, setKind] = useState(incenseCount ? 'incense' : 'sandal');
  const [prayer, setPrayer] = useState(defaultPrayer);
  const [bow, setBow] = useState(0);
  const [placed, setPlaced] = useState(already ? 3 : 0);
  const [localError, setLocalError] = useState('');
  const inserting = useRef(false);
  const label = kind === 'sandal' ? '檀香' : '清香';
  const elapsed = useStill(step === 'still');
  const blocked = !washed || (!incenseCount && !sandalCount);
  const blockedText = !washed ? '手还没有净。先回山门净手，再来上香。' : '香已用完。先去客堂取香。';
  const leaveLabel = !washed ? '回山门净手' : '去客堂取香';
  const panRef = usePanCenter(`${hallId}:${entered}:${step}`);
  const isBowing = step === 'bowing';
  const isPlacing = step === 'insert' || step === 'inserting';

  useEffect(() => {
    if (step !== 'lighting' && step !== 'bowing') return;
    const timer = window.setTimeout(() => {
      if (step === 'lighting') setStep('hold');
      else {
        setBow(bow + 1);
        setStep(bow === 2 ? 'done' : 'still');
      }
    }, step === 'lighting' ? LIGHT_MS : BOW_MS);
    return () => window.clearTimeout(timer);
  }, [step, bow]);

  const placeTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(placeTimer.current), []);

  function insertIncense() {
    if (step !== 'insert' || inserting.current || placed >= 3 || already) return;
    inserting.current = true;
    setLocalError('');
    setStep('inserting');
    placeTimer.current = window.setTimeout(async () => {
      if (placed < 2) {
        setPlaced(placed + 1);
        setStep('insert');
        inserting.current = false;
        return;
      }
      // A bundle is one inventory item. Never charge for an individual stick.
      try {
        await onUse(kind);
      } catch (reason) {
        setLocalError(reason instanceof Error ? reason.message : '这炉香没有插上');
        setStep('insert');
        inserting.current = false;
        return;
      }
      setPlaced(3);
      setStep('still');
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
          <IncenseStage step={step} placed={placed} visitor={visitor} sandal={kind === 'sandal'}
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
          <p className="rite-step">{hallName} · {step === 'take' ? '取香' : step === 'light' ? '点香' : step === 'lighting' ? '晃灭明火' : step === 'hold' ? '举香齐眉' : isPlacing ? '敬香' : step === 'done' ? '焚香礼毕' : '合掌礼拜'}</p>
          {localError && <p className="error">{localError}</p>}
          {step === 'take' ? (
            <div>
              <p>取一炉香，三支同敬。</p>
              <p className="hint">清香 {incenseCount} 炉 · 檀香 {sandalCount} 炉</p>
                <div className="incense-pick">
                  {incenseCount ? (
                    <button className="incense-bundle" type="button" onClick={() => { setKind('incense'); setStep('light'); }}>
                      <img src={imageUrl('/temple/incense-sticks.png?v=3')} alt="" />
                      <span>清香</span>
                    </button>
                  ) : null}
                  {sandalCount ? (
                    <button className="incense-bundle is-sandal" type="button" onClick={() => { setKind('sandal'); setStep('light'); }}>
                      <img src={imageUrl('/temple/incense-sticks.png?v=3')} alt="" />
                      <span>檀香</span>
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
            <PrayerField prayer={prayer} onChange={setPrayer} hint="举香齐眉，默念心愿。" />
            <button className="rite-act" type="button" onClick={() => setStep('insert')}>上前敬香</button>
          </>}
          {isPlacing && <>
            <p className="offering-count">第{['一','二','三'][placed]}支 · {offerings[placed]}</p>
            <p className="hint">{step === 'inserting' ? '将香轻轻插稳。' : '轻点香炉，先中、再右、后左。'}</p>
            <button className="rite-act" type="button" disabled={step==='inserting'} onClick={insertIncense}>
              {step==='inserting' ? '正在插香…' : '插入第' + ['一','二','三'][placed] + '支'}
            </button>
          </>}
          {(step === 'still' || isBowing) && <>
            <p className="offering-count">第 {bow+1} 拜 / 3</p>
            {isBowing ? <p>{BOW_LINES[bow]}</p> : <>
              {prayer && <p className="rite-prayer-text">{prayer}</p>}
              <StillMind elapsed={elapsed} readyLabel="可以拜了" />
              <button className="rite-act" type="button" disabled={elapsed < STILL_MIN} onClick={() => setStep('bowing')}>
                {elapsed < STILL_MIN ? `合掌静思 · ${STILL_MIN - elapsed} 秒` : '躬身礼拜'}
              </button>
            </>}
          </>}
          {step === 'done' && <>
            <p>{burn === 'spent' ? '炉中香已焚净。' : '三支香已安放炉中。'}</p>
            <p className="hint">请从侧门进殿跪拜。</p>
            <button className="rite-act" type="button" onClick={onLeave}>礼毕，回到院里</button>
          </>}
        </div>
      )}
    </div>
  );
}

type KneelSave = { seat: 'left' | 'right' | null; step: 'choose' | 'sit' | 'still' | 'kowtow' | 'done'; bow: number };

function kneelKey(hall: string) {
  return `luckystar.kneel.${hall}`;
}

function loadKneel(hall: string): KneelSave | null {
  try {
    const raw = JSON.parse(sessionStorage.getItem(kneelKey(hall)) || 'null') as KneelSave | null;
    return raw && typeof raw === 'object' ? raw : null;
  } catch {
    return null;
  }
}

export function HallRite({
  hall,
  visitor,
  offered,
  already,
  startSeat = null,
  onDone,
}: {
  hall: string;
  visitor: VisitorLook | null;
  offered: boolean;
  already: boolean;
  startSeat?: 'left' | 'right' | null;
  onDone: () => void;
}) {
  const saved = already ? null : loadKneel(hall);
  const [seat] = useState<'left' | 'right' | null>(saved?.seat ?? startSeat);
  const [step, setStep] = useState<'choose' | 'sit' | 'still' | 'kowtow' | 'done'>(already ? 'done' : saved?.step && saved.step !== 'done' ? saved.step : startSeat ? 'sit' : 'choose');
  const [bow, setBow] = useState(saved?.bow ?? 0);
  const poses = visitor ? visitorPoses(visitor) : null;
  const elapsed = useStill(step === 'still');

  useEffect(() => {
    if (already || step === 'done') {
      sessionStorage.removeItem(kneelKey(hall));
      return;
    }
    sessionStorage.setItem(kneelKey(hall), JSON.stringify({ seat, step, bow }));
  }, [already, hall, seat, step, bow]);

  useEffect(() => {
    if (step !== 'sit') return;
    const timer = window.setTimeout(() => setStep('still'), 1200);
    return () => window.clearTimeout(timer);
  }, [step]);

  if (already || step === 'done') return <p className="hint">这一殿的跪拜已经礼毕。</p>;

  if (!offered) {
    return (
      <div className="rite">
        <p className="hint">先在院里把香上完，再进殿跪拜祈福。</p>
      </div>
    );
  }

  return (
    <div className="rite">
      <p className="rite-step">跪拜祈福 · {step === 'sit' ? '坐下合十' : `第 ${Math.min(bow + 1, 3)} 拜 / 3`}</p>

      {step === 'sit' ? (
        <div>
          {poses ? <VisitorPose src={poses.kneel} caption={`你在${seat === 'right' ? '右' : '左'}垫坐下，双手合十`} /> : null}
          <p>已经坐下。双手合十，准备静思。</p>
        </div>
      ) : null}

      {step === 'still' ? (
        <div>
          {poses ? <VisitorPose src={poses.kneel} caption="双手合十，静思" onClick={elapsed >= STILL_MIN ? () => setStep('kowtow') : undefined} action={elapsed >= STILL_MIN ? '头朝下磕头' : undefined} /> : null}
          <p>坐在垫上，双手合十。静思之后，再磕头。</p>
          <StillMind elapsed={elapsed} readyLabel="可以磕头了" />
          {poses ? null : (
            <button className="rite-act" type="button" disabled={elapsed < STILL_MIN} onClick={() => setStep('kowtow')}>
              {elapsed < STILL_MIN ? `静思中 · ${STILL_MIN - elapsed} 秒后可磕头` : '头朝下磕头'}
            </button>
          )}
        </div>
      ) : null}

      {step === 'kowtow' ? (
        <div>
          {poses ? (
            <VisitorPose
              src={poses.kowtow}
              caption={KOWTOW_LINES[Math.min(bow, 2)]}
              action="抬起"
              onClick={() => {
                const next = bow + 1;
                setBow(next);
                if (next >= 3) {
                  onDone();
                  setStep('done');
                  return;
                }
                setStep('still');
              }}
            />
          ) : <p>{KOWTOW_LINES[Math.min(bow, 2)]}</p>}
          <p>头已经低下。点一下，抬起这一拜。</p>
          {poses ? null : (
            <button
              className="rite-act"
              type="button"
              onClick={() => {
                const next = bow + 1;
                setBow(next);
                if (next >= 3) {
                  onDone();
                  setStep('done');
                  return;
                }
                setStep('still');
              }}
            >
              抬起
            </button>
          )}
        </div>
      ) : null}
    </div>
  );
}

export function PaperRite({
  visitor,
  hallId,
  hallName,
  plaque,
  cover,
  prayer: defaultPrayer,
  washed,
  paperCount,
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
  paperCount: number;
  onNeedWash: () => void;
  onNeedShop: () => void;
  onUse: (id: string) => Promise<void>;
  onDone: (wish: string) => void;
  onLeave: () => void;
  onWays?: () => void;
}) {
  const [entered, setEntered] = useState(false);
  const [step, setStep] = useState<'ready' | 'burning' | 'done'>('ready');
  const [prayer, setPrayer] = useState(defaultPrayer);
  const [localError, setLocalError] = useState('');
  const hands = visitor?.wash ?? '/temple/pov-wash-man-young.png';
  const blocked = !washed || paperCount < 1;
  const blockedText = !washed ? '手还没有净。先回山门净手，再来烧纸。' : '没有纸钱。先去客堂取。';
  const leaveLabel = !washed ? '回山门净手' : '去客堂取纸钱';

  useEffect(() => {
    setPrayer(defaultPrayer);
  }, [defaultPrayer]);

  async function burn() {
    setLocalError('');
    setStep('burning');
    try {
      await onUse('paper');
      onDone(prayer.trim());
      window.setTimeout(() => setStep('done'), 2200);
    } catch (reason) {
      setLocalError(reason instanceof Error ? reason.message : '纸钱没有烧成');
      setStep('ready');
    }
  }

  const panRef = usePanCenter(`${hallId}:${entered}:${step}`);

  return (
    <div className="rite-scene">
      <div className="rite-pan" ref={panRef}>
      <div className={`${step === 'burning' ? 'rite-view is-lowering' : 'rite-view'} scene scene-${hallId}`}>
        <img className="rite-bg" {...sceneImage(cover)} alt={hallName} />
        <NightLights src={cover} />
        <RitePlaque text={plaque} />
        {onWays ? (
          <button className="ways-hit" type="button" onClick={onWays} aria-label="快速到达">
            快速到达
          </button>
        ) : null}
        {entered && step !== 'done' ? <RiteHands src={hands} lowering={step === 'burning'} /> : null}
      </div>
      </div>

        {!entered ? (
          <RiteGate
            title="烧纸"
            hallName={hallName}
            blocked={blocked}
            blockedText={blockedText}
            onEnter={() => setEntered(true)}
            onLeave={!washed ? onNeedWash : blocked ? onNeedShop : onLeave}
            leaveLabel={leaveLabel}
          />
        ) : null}

        {entered && step !== 'done' ? (
          <div className="rite-hud">
            {localError ? <p className="error">{localError}</p> : null}
            <p className="rite-step">烧纸祈福 · {step === 'burning' ? '焚烧' : '入炉'}</p>
            <p className="hint">{rhythmHint()}</p>
            <button
              className={step === 'burning' ? 'paper-burn is-burning is-yard' : 'paper-burn is-yard'}
              type="button"
              disabled={step !== 'ready'}
              onClick={() => void burn()}
              aria-label="把纸钱放入炉中焚化"
            >
              <PaperFurnace />
              <span>{step === 'burning' ? '纸钱正在炉中焚化' : `${hallName}外的化宝炉`}</span>
            </button>
            {step === 'ready' ? (
              <div>
                <p>以自己的眼睛看炉。双手捧着纸钱。点化宝炉，把纸钱放进去焚化。纸灰留在炉里，不带进殿。</p>
                <p className="hint">纸钱 {paperCount}。</p>
                <PrayerField prayer={prayer} onChange={setPrayer} hint={`${hallName}默认祈祷，也可以说出自己的祈祷。`} />
              </div>
            ) : (
              <p className="hint">火起来了。等纸钱烧透。</p>
            )}
          </div>
        ) : null}

        {step === 'done' ? (
          <div className="rite-hud is-done">
            <p>烧纸礼毕。可以退出。</p>
            <button className="rite-act" type="button" onClick={onLeave}>礼毕，回到院里</button>
          </div>
        ) : null}
    </div>
  );
}
