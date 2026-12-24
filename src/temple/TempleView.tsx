import { NightLights } from './NightLights';
import { Censer, PaperFurnace } from './Vessels';
import { sceneImage } from './images';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { useAuth } from '../auth';
import type { Profile } from '../types';
import { ARTICLES, DEAD_RELATIONS, WISH_KINDS, hallOf, lunarMark, nextHall, prevHall, type HallId } from './catalog';
import { ShrineTower } from './ShrineTower';
import { loadBook, saveBook, type Book } from './records';
import { VisitorNeedProfile, VisitorWash } from './VisitorPresence';
import { HallRite, PaperRite, TowerPrayer, YardRite } from './Rite';
import { burnState, clearBowed, clearBurns, loadBowed, loadBurns, loadNoticed, markBurn, markNoticed, saveBowed, type BurnMap } from './burn';
import { visitorFromProfile } from './visitor';
import { Panorama } from './Panorama';
import { approachRoad, hallLabel, parseRoad, roadPlace, roadScene, type Place } from './roads';

const PLAQUES: Partial<Record<HallId, string>> = {
  gate: '棲雲寺',
  office: '客堂',
  library: '藏經閣',
  maitreya: '天王殿',
  mahavira: '大雄寶殿',
  guanyin: '觀音閣',
  wenshu: '文殊閣',
  wenchang: '文昌閣',
  yaoshi: '藥師殿',
  tower: '延壽塔',
  dizang: '地藏殿',
  wealth: '財神廟',
};

const COUPLETS: Partial<Record<HallId, { upper: string; lower: string }>> = {
  gate: { upper: '晨鐘暮鼓醒塵夢', lower: '淨水香煙洗俗心' },
  office: { upper: '一鉢香燈隨緣供', lower: '滿堂賓客以禮來' },
  library: { upper: '貝葉藏經開智慧', lower: '樓臺靜讀養清心' },
  maitreya: { upper: '大肚能容天下事', lower: '笑口常開世間春' },
  mahavira: { upper: '佛光普照三千界', lower: '法雨均霑萬億身' },
  guanyin: { upper: '楊柳枝頭甘露灑', lower: '蓮花座上慈雲生' },
  wenshu: { upper: '智劍斬開煩惱網', lower: '青獅踏碎是非塵' },
  wenchang: { upper: '筆底文光聯北斗', lower: '樓頭桂影接青雲' },
  yaoshi: { upper: '琉璃光裡消災厄', lower: '藥師願中續壽元' },
  dizang: { upper: '錫杖明開幽暗路', lower: '摩尼光照往生人' },
  wealth: { upper: '鞭指四方招寶至', lower: '燈開一夜進財來' },
};

const SIDE_COUPLETS: Partial<Record<HallId, { upper: string; lower: string }>> = {
  office: { upper: '客堂香燈照本心', lower: '客堂香影映三生' },
  maitreya: { upper: '布袋全空容甚物', lower: '跏趺半坐笑何人' },
  wenshu: { upper: '智燈照徹三千界', lower: '慧劍長懸萬古心' },
};

const COUPLET_TONE: Partial<Record<HallId, string>> = {
  gate: 'tone-red',
  office: 'tone-wood',
  library: 'tone-wood',
  maitreya: 'tone-red',
  mahavira: 'tone-red',
  guanyin: 'tone-wood',
  wenshu: 'tone-red',
  wenchang: 'tone-wood',
  yaoshi: 'tone-red',
  dizang: 'tone-stone',
  wealth: 'tone-red',
};

const SCENES: Partial<Record<HallId, { cover: string; inside?: string }>> = {
  gate: { cover: '/temple/gate.jpg?v=12' },
  office: { cover: '/temple/office-yard.jpg?v=9', inside: '/temple/office.jpg?v=5' },
  library: { cover: '/temple/library-yard.jpg?v=10', inside: '/temple/library.jpg' },
  maitreya: { cover: '/temple/maitreya-yard.jpg?v=18', inside: '/temple/maitreya.jpg?v=11' },
  mahavira: { cover: '/temple/mahavira-yard.jpg?v=13', inside: '/temple/mahavira.jpg?v=11' },
  guanyin: { cover: '/temple/guanyin-yard.jpg?v=14', inside: '/temple/guanyin.jpg?v=11' },
  wenshu: { cover: '/temple/wenshu-yard.jpg?v=9', inside: '/temple/wenshu.jpg?v=11' },
  wenchang: { cover: '/temple/wenchang-yard.jpg?v=9', inside: '/temple/wenchang.jpg?v=11' },
  yaoshi: { cover: '/temple/yaoshi-yard.jpg?v=14', inside: '/temple/yaoshi.jpg?v=11' },
  tower: { cover: '/temple/tower-yard.jpg?v=3' },
  dizang: { cover: '/temple/dizang-yard.jpg?v=10', inside: '/temple/dizang.jpg?v=11' },
  wealth: { cover: '/temple/wealth-yard.jpg?v=22', inside: '/temple/wealth.jpg?v=13' },
  pool: { cover: '/temple/pool.jpg?v=2' },
};

const BACK_SCENES: Record<string, string> = {
  weituo: '/temple/weituo.jpg',
  bigan: '/temple/bigan.jpg',
};

function aheadName(id: HallId) {
  const next = nextHall(id);
  if (!next) return '出寺';
  return PLAQUES[next] || hallOf(next).name;
}

function backName(id: HallId) {
  const prev = prevHall(id);
  if (!prev || prev === 'gate') return '山门';
  return PLAQUES[prev] || hallOf(prev).name;
}

function Plaque({ text }: { text: string }) {
  const chars = [...text];
  return (
    <span className={chars.length > 3 ? 'plaque long' : 'plaque'} data-count={chars.length}>
      <span>
        {chars.map((ch, index) => <i key={index}>{ch}</i>)}
      </span>
    </span>
  );
}

function WalkHit({
  dir,
  label,
  onClick,
}: {
  dir: 'back' | 'ahead' | 'leave';
  label: string;
  onClick: () => void;
}) {
  return (
    <button className={`walk-hit walk-${dir}`} type="button" onClick={onClick} aria-label={label}>
      <span className="way-sign">
        {dir === 'ahead' ? null : <i aria-hidden="true">←</i>}
        <b>{label}</b>
        {dir === 'ahead' ? <i aria-hidden="true">→</i> : null}
      </span>
    </button>
  );
}

function WaysHit({ onClick }: { onClick: () => void }) {
  return (
    <button className="ways-hit" type="button" onClick={onClick} aria-label="快速到达">
      快速到达
    </button>
  );
}

function ScenePan({ watch, children }: { watch: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const syncCaption = () => {
      const scene = el.firstElementChild;
      if (!(scene instanceof HTMLElement)) return;
      const shift = el.scrollLeft + el.clientWidth / 2 - scene.clientWidth / 2;
      el.style.setProperty('--caption-shift', `${shift}px`);
    };
    const center = () => {
      if (el.scrollWidth > el.clientWidth + 1) {
        el.scrollLeft = (el.scrollWidth - el.clientWidth) / 2;
      }
      syncCaption();
    };
    center();
    const frame = window.requestAnimationFrame(center);
    const observer = new ResizeObserver(center);
    observer.observe(el);
    if (el.firstElementChild) observer.observe(el.firstElementChild);
    el.addEventListener('scroll', syncCaption, { passive: true });
    window.addEventListener('resize', center);
    return () => {
      window.cancelAnimationFrame(frame);
      observer.disconnect();
      el.removeEventListener('scroll', syncCaption);
      window.removeEventListener('resize', center);
    };
  }, [watch]);
  return <div className="scene-pan" ref={ref}>{children}</div>;
}

function SceneDock({
  actions,
}: {
  actions: { label: string; onClick: () => void; disabled?: boolean; primary?: boolean }[];
}) {
  return (
    <div className="scene-dock">
      {actions.map((action) => (
        <button
          key={action.label}
          type="button"
          className={action.primary ? 'is-primary' : undefined}
          disabled={action.disabled}
          onClick={action.onClick}
        >
          {action.label}
        </button>
      ))}
    </div>
  );
}

function DoorHit({
  side,
  label,
  sign,
  disabled = false,
  onClick,
}: {
  side: 'left' | 'right' | 'center' | 'tower';
  label: string;
  sign?: string;
  disabled?: boolean;
  onClick: () => void;
}) {
  const marker = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = marker.current;
    if (!el || !('IntersectionObserver' in window)) return;
    // Portrait scenes pan horizontally. Keep the doorway clickable even when its sign is clipped.
    const observer = new IntersectionObserver(([entry]) => {
      el.classList.toggle('is-clipped', entry.intersectionRatio < .99);
    }, { root: el.closest('.scene-pan'), threshold: .99 });
    observer.observe(el);
    return () => observer.disconnect();
  }, [sign]);

  return (
    <button
      className={`door-hit door-${side}${sign ? ' is-entry' : ''}`}
      type="button"
      disabled={disabled}
      onClick={onClick}
      aria-label={label}
    >
      {sign ? (
        <span ref={marker} className="entry-sign" aria-hidden="true">
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M2.5 8 8 3l5.5 5M2.5 13 8 8l5.5 5" />
          </svg>
          {sign}
        </span>
      ) : <span className="tip">{label}</span>}
    </button>
  );
}

function ScenePanel({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <div className="scene-panel" role="dialog" aria-label={title}>
      <button className="panel-close" type="button" onClick={onClose} aria-label="收起">×</button>
      <h2>{title}</h2>
      {children}
    </div>
  );
}

function StageFill({ src }: { src: string }) {
  return <img className="stage-fill" {...sceneImage(src)} alt="" aria-hidden="true" />;
}

function BurnNotices({
  halls,
  onAck,
}: {
  halls: string[];
  onAck: (id: string) => void;
}) {
  if (!halls.length) return null;
  return (
    <>
      {halls.map((id) => (
        <div key={id} className="burn-notice" role="status">
          <p>你在{hallOf(id as HallId).name}香炉里插的香已经焚净。</p>
          <button className="ghost" type="button" onClick={() => onAck(id)}>知道了</button>
        </div>
      ))}
    </>
  );
}

function YardCenser({ burn, onOpen }: { burn: 'none' | 'lit' | 'spent'; onOpen: () => void }) {
  return (
    <button className="yard-censer-wrap" type="button" onClick={onOpen} aria-label="焚香祈福">
      <Censer burn={burn} />
      <span className="tip">焚香祈福</span>
    </button>
  );
}

export function TempleView({
  profile,
  onLogin,
  onAccount,
  onCheckin,
  homeKey = 0,
}: {
  profile: Profile | null;
  onLogin: () => void;
  onAccount: () => void;
  onCheckin: () => void;
  homeKey?: number;
}) {
  const { session, offline, exchangeTemple, consumeTemple } = useAuth();
  const [place, setPlace] = useState<Place>('map');
  const [mapFrom, setMapFrom] = useState<Place>('map');
  const [book, setBook] = useState<Book>(() => loadBook());
  const visitor = visitorFromProfile(profile);
  const [washed, setWashed] = useState(() => sessionStorage.getItem('luckystar.washed') === '1');
  const [washing, setWashing] = useState(false);
  const [offered, setOffered] = useState<string[]>(() => JSON.parse(sessionStorage.getItem('luckystar.offered') || '[]'));
  const [bowed, setBowed] = useState<string[]>(() => loadBowed());
  const [burns, setBurns] = useState<BurnMap>(() => loadBurns());
  const [noticed, setNoticed] = useState<string[]>(() => loadNoticed());
  const [now, setNow] = useState(() => Date.now());
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [entered, setEntered] = useState(false);
  const [doorNote, setDoorNote] = useState('');
  const [yardRite, setYardRite] = useState<'incense' | 'paper' | 'pray' | null>(null);
  const [panel, setPanel] = useState<'guide' | 'shop' | 'ways' | 'wish' | 'memorial' | 'inquiry' | 'read' | 'shrine' | null>(null);
  const [kneelSeat, setKneelSeat] = useState<'left' | 'right' | null>(null);
  const mark = lunarMark();
  const bag = session?.bag ?? [];

  useEffect(() => {
    setEntered(false);
    setDoorNote('');
    setWashing(false);
    setYardRite(null);
    setPanel(null);
    setKneelSeat(null);
  }, [place]);

  useEffect(() => {
    if (!homeKey) return;
    setMapFrom('map');
    setPlace('map');
  }, [homeKey]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const finishWash = useCallback(() => {
    sessionStorage.setItem('luckystar.washed', '1');
    setWashed(true);
    setWashing(false);
  }, []);

  function write(next: Book) {
    saveBook(next);
    setBook(next);
  }

  function wash() {
    if (washed || washing) return;
    setError('');
    setDoorNote('');
    setWashing(true);
  }

  function leave() {
    sessionStorage.removeItem('luckystar.washed');
    sessionStorage.removeItem('luckystar.offered');
    clearBurns();
    clearBowed();
    setWashed(false);
    setOffered([]);
    setBowed([]);
    setBurns({});
    setNoticed([]);
    setPlace('map');
    setMapFrom('map');
  }

  function count(id: string) {
    return bag.find((item) => item.id === id)?.count ?? 0;
  }

  async function buy(id: string) {
    if (!session?.user) {
      onLogin();
      return;
    }
    setBusy(true);
    setError('');
    try {
      await exchangeTemple(id);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : '兑换没有完成');
    } finally {
      setBusy(false);
    }
  }

  async function useGoods(id: string) {
    if (!session?.user) {
      onLogin();
      throw new Error('请先登录');
    }
    await consumeTemple(id);
  }

  function walkOn(id: HallId) {
    if (!visitor) return;
    setError('');
    setEntered(false);
    setDoorNote('');
    setYardRite(null);
    if (id === 'library') {
      leave();
      return;
    }
    const next = nextHall(id);
    if (next) setPlace(roadPlace(id, next));
    else leave();
  }

  function enterFromGate() {
    if (!visitor) return;
    if (!washed) {
      setDoorNote('先到左边石盆净手。');
      return;
    }
    setPlace(roadPlace('gate', 'office'));
  }

  function openMap() {
    setMapFrom(place === 'map' ? mapFrom : place);
    setYardRite(null);
    setPanel(null);
    setPlace('map');
  }

  function closeMap() {
    setPlace(mapFrom === 'map' ? 'map' : mapFrom);
  }

  function goHall(id: HallId) {
    if (!visitor) return;
    setError('');
    setEntered(false);
    setDoorNote('');
    setYardRite(null);
    setPanel(null);
    setKneelSeat(null);
    if (id !== 'gate' && !washed) {
      setPlace('path');
      setDoorNote('先到左边石盆净手。');
      return;
    }
    if (id === 'gate') {
      setPlace('path');
      return;
    }
    const road = approachRoad(id);
    setPlace(road ? roadPlace(road.from, road.to) : 'path');
  }

  function walkBack(id: HallId) {
    const prev = prevHall(id);
    setEntered(false);
    setYardRite(null);
    setPanel(null);
    if (!prev) {
      setPlace('path');
      return;
    }
    setPlace(roadPlace(prev, id));
  }

  const spentHalls = Object.keys(burns).filter((id) => burnState(burns[id], now) === 'spent' && !noticed.includes(id));

  if (place === 'path') {
    return (
      <section className="temple is-stage">
        <StageFill src="/temple/gate.jpg?v=12" />
        <BurnNotices halls={spentHalls} onAck={(id) => setNoticed(markNoticed(id))} />
        {!visitor && <VisitorNeedProfile loggedIn={Boolean(session?.user)} onFill={session?.user ? onAccount : onLogin} />}
        {washing && visitor ? <VisitorWash visitor={visitor} onDone={finishWash} /> : null}
        <ScenePan watch="gate">
        <figure className="scene scene-gate">
          <img className="facade" {...sceneImage('/temple/gate.jpg?v=12')} alt="棲雲寺" />
          <NightLights src={'/temple/gate.jpg?v=12'} />
          <Plaque text="棲雲寺" />
          <span className="couplet right tone-red" tabIndex={0}>
            {[...COUPLETS.gate!.upper].map((ch, index) => <i key={index}>{ch}</i>)}
            <em className="zoom">{COUPLETS.gate!.upper}</em>
          </span>
          <span className="couplet left tone-red" tabIndex={0}>
            {[...COUPLETS.gate!.lower].map((ch, index) => <i key={index}>{ch}</i>)}
            <em className="zoom">{COUPLETS.gate!.lower}</em>
          </span>
          <button className={washing ? 'wash-hit is-washing' : 'wash-hit'} type="button" onClick={wash} disabled={washing || !visitor} aria-label="净手">
            <span className="tip">{washing ? '净手中' : washed ? '手已洗净' : '石盆净手'}</span>
          </button>
          <DoorHit side="left" label="入寺，前往客堂" sign={washed ? '入寺' : undefined} disabled={!visitor} onClick={enterFromGate} />
          <DoorHit side="center" label="入寺，前往客堂" sign={washed ? '入寺' : undefined} disabled={!visitor} onClick={enterFromGate} />
          <DoorHit side="right" label="入寺，前往客堂" sign={washed ? '入寺' : undefined} disabled={!visitor} onClick={enterFromGate} />
          <button className="notice-board" type="button" onClick={() => setPanel('guide')} aria-label="入寺须知">
            <span>入寺须知</span>
          </button>
          <WalkHit dir="leave" label="出寺" onClick={leave} />
          <WalkHit dir="ahead" label="往客堂" onClick={enterFromGate} />
          <WaysHit onClick={openMap} />
          <p className="scene-caption">
            {doorNote || (
              <>
                {mark ? `今日农历${mark}。` : ''}
                {washing ? '正在净手。' : washed ? '手已洗净。从门洞进去。' : '点左边石盆净手。点中门右边石框看须知。'}
              </>
            )}
          </p>
          {panel === 'guide' ? (
            <ScenePanel title="入寺须知" onClose={() => setPanel(null)}>
              <p className="hint">此为礼佛与记录，不代替真实寺院。</p>
              <Library />
            </ScenePanel>
          ) : null}
        </figure>
        </ScenePan>
        <SceneDock
          actions={[
            { label: washing ? '净手中' : washed ? '手已洗净' : '净手', onClick: wash, disabled: washing || !visitor || washed },
            { label: '入寺须知', onClick: () => setPanel('guide') },
            { label: '出寺', onClick: leave },
            { label: '往客堂', onClick: enterFromGate, primary: true },
            { label: '快速到达', onClick: openMap },
          ]}
        />
      </section>
    );
  }

  if (place === 'map') {
    return (
      <Panorama
        current={mapFrom}
        visitor={visitor}
        loggedIn={Boolean(session?.user)}
        onFill={session?.user ? onAccount : onLogin}
        onPick={goHall}
        onBack={closeMap}
        onGate={() => setPlace('path')}
        home={mapFrom === 'map'}
      />
    );
  }

  const road = parseRoad(place);
  if (road) {
    const scene = roadScene(road.from, road.to);
    const ahead = hallLabel(road.to);
    const behind = hallLabel(road.from);
    return (
      <section className="temple is-stage">
        <StageFill src={scene.src} />
        <BurnNotices halls={spentHalls} onAck={(id) => setNoticed(markNoticed(id))} />
        {!visitor && <VisitorNeedProfile loggedIn={Boolean(session?.user)} onFill={session?.user ? onAccount : onLogin} />}
        <ScenePan watch={place}>
        <figure className={scene.src.includes('road-gate-office') ? 'scene scene-road scene-road-office' : 'scene scene-road'}>
          <img className="facade" {...sceneImage(scene.src)} alt={`${behind}通往${ahead}的山路`} />
          <NightLights src={scene.src} />
          {scene.src.includes('road-gate-office') ? (
            <>
              <span className="couplet right tone-red" tabIndex={0}>
                {[...'一径松风迎客履'].map((ch, index) => <i key={index}>{ch}</i>)}
                <em className="zoom">一径松风迎客履</em>
              </span>
              <span className="couplet left tone-red" tabIndex={0}>
                {[...'三门云影入堂心'].map((ch, index) => <i key={index}>{ch}</i>)}
                <em className="zoom">三门云影入堂心</em>
              </span>
            </>
          ) : null}
          <WalkHit
            dir="back"
            label={behind}
            onClick={() => setPlace(road.from === 'gate' ? 'path' : road.from)}
          />
          <WalkHit
            dir="ahead"
            label={`往${ahead}`}
            onClick={() => setPlace(road.to)}
          />
          <WaysHit onClick={openMap} />
          <p className="scene-caption">山路两侧有小佛像、佛龛和花木。前面是{ahead}，后面是{behind}。</p>
        </figure>
        </ScenePan>
        <SceneDock
          actions={[
            { label: behind, onClick: () => setPlace(road.from === 'gate' ? 'path' : road.from) },
            { label: `往${ahead}`, onClick: () => setPlace(road.to), primary: true },
            { label: '快速到达', onClick: openMap },
          ]}
        />
      </section>
    );
  }

  const hall = hallOf(place as HallId);
  const scene = SCENES[hall.id];
  const showInside = Boolean(scene?.inside && entered);
  const picture = showInside ? scene?.inside : scene?.cover;
  const frontOpen = hall.id === 'office' || hall.id === 'library';
  const entryAction = hall.id === 'office' ? '入客堂' : hall.id === 'library' ? '入阁' : '入殿';
  const hallBurn = burnState(burns[hall.id], now);

  function enterSide() {
    setEntered(true);
    setDoorNote('');
  }

  if (yardRite === 'incense' && hall.incense) {
    return (
      <section className="temple is-stage is-rite">
        <StageFill src={scene?.cover || ''} />
        <BurnNotices halls={spentHalls} onAck={(id) => setNoticed(markNoticed(id))} />
        {visitor ? null : <VisitorNeedProfile loggedIn={Boolean(session?.user)} onFill={session?.user ? onAccount : onLogin} />}
        {error ? <p className="error">{error}</p> : null}
        <YardRite
          key={`${hall.id}-incense`}
          visitor={visitor}
          hallId={hall.id}
          hallName={hall.name}
          plaque={PLAQUES[hall.id]}
          cover={scene?.cover || ''}
          prayer={hall.prayer}
          washed={washed}
          already={offered.includes(hall.id)}
          burn={hallBurn}
          incenseCount={count('incense')}
          sandalCount={count('sandal')}
          onNeedWash={() => { setYardRite(null); setPlace('path'); }}
          onNeedShop={() => { setYardRite(null); setPlace('office'); setEntered(true); }}
          onUse={useGoods}
          onLeave={() => setYardRite(null)}
          onWays={() => { setYardRite(null); openMap(); }}
          onDone={(incense, wish) => {
            const nextOffered = offered.includes(hall.id) ? offered : [...offered, hall.id];
            sessionStorage.setItem('luckystar.offered', JSON.stringify(nextOffered));
            setOffered(nextOffered);
            setBurns(markBurn(hall.id));
            write({
              ...book,
              rites: [{ id: `${Date.now()}`, hall: hall.name, incense, wish, at: new Date().toISOString() }, ...book.rites].slice(0, 40),
            });
          }}
        />
      </section>
    );
  }

  if (yardRite === 'paper' && hall.paper) {
    return (
      <section className="temple is-stage is-rite">
        <StageFill src={scene?.cover || ''} />
        <BurnNotices halls={spentHalls} onAck={(id) => setNoticed(markNoticed(id))} />
        {visitor ? null : <VisitorNeedProfile loggedIn={Boolean(session?.user)} onFill={session?.user ? onAccount : onLogin} />}
        {error ? <p className="error">{error}</p> : null}
        <PaperRite
          key={`${hall.id}-paper`}
          visitor={visitor}
          hallId={hall.id}
          hallName={hall.name}
          plaque={PLAQUES[hall.id]}
          cover={scene?.cover || ''}
          prayer={hall.prayer}
          washed={washed}
          paperCount={count('paper')}
          onNeedWash={() => { setYardRite(null); setPlace('path'); }}
          onNeedShop={() => { setYardRite(null); setPlace('office'); setEntered(true); }}
          onUse={useGoods}
          onLeave={() => setYardRite(null)}
          onWays={() => { setYardRite(null); openMap(); }}
          onDone={(wish) => {
            write({
              ...book,
              rites: [{ id: `${Date.now()}`, hall: `${hall.name}纸钱`, incense: '纸钱', wish, at: new Date().toISOString() }, ...book.rites].slice(0, 40),
            });
          }}
        />
      </section>
    );
  }

  if (panel === 'shrine' && hall.id === 'tower') {
    return <ShrineTower
      book={book}
      now={now}
      loggedIn={Boolean(session?.user)}
      hasTicket={count('shrine') > 0}
      onClose={() => setPanel(null)}
      onLogin={onLogin}
      onShop={() => { setPanel(null); setPlace('office'); setEntered(true); }}
      onUse={useGoods}
      onSave={write}
    />;
  }

  const kneelingOpen = Boolean(hall.incense && showInside && offered.includes(hall.id) && !bowed.includes(hall.id));
  const yardCaption = hall.id === 'office'
    ? (showInside ? '点柜台兑换。' : '点任一扇门进入客堂。')
    : hall.id === 'library'
      ? (showInside ? '点书案读经。' : '点任一扇门入阁读经。')
      : hall.id === 'pool'
        ? '点池边红绸，把愿系上。'
        : hall.id === 'tower'
          ? '塔外双手合十祈福。点塔门入塔，选龛供奉。'
        : hall.incense && !showInside
            ? (offered.includes(hall.id)
              ? (hallBurn === 'spent' ? '你的香已焚净。点左右侧门入殿。' : '香在炉中。点左右侧门入殿。')
              : (hall.paper ? '左右侧门入殿，香炉上香，化宝炉烧纸。' : '点左右侧门入殿，点香炉上香。'))
            : hall.incense && showInside
              ? (bowed.includes(hall.id) ? '跪拜礼毕。点旁边退出。' : offered.includes(hall.id) ? '点左右坐垫跪下。' : '先在院里上香，再进殿跪拜。')
              : hall.seek;

  return (
    <section className="temple is-stage">
      <StageFill src={picture || scene?.cover || ''} />
      <BurnNotices halls={spentHalls} onAck={(id) => setNoticed(markNoticed(id))} />
      {!visitor && <VisitorNeedProfile loggedIn={Boolean(session?.user)} onFill={session?.user ? onAccount : onLogin} />}
      {washing && visitor && hall.id === 'gate' ? <VisitorWash visitor={visitor} onDone={finishWash} /> : null}
      <article className={scene ? 'hall scene-hall' : 'hall'}>
        {scene ? (
          <ScenePan watch={`${hall.id}:${showInside ? 'in' : 'yard'}`}>
          <figure className={`scene scene-${hall.id}${showInside ? ' is-inside' : ''}`}>
            <img className={showInside ? 'inside' : 'facade'} {...sceneImage(picture || '')} alt={hall.name} />
            <NightLights src={picture || ''} />
            {(!showInside || hall.id === 'office') && PLAQUES[hall.id] ? (
              <Plaque text={PLAQUES[hall.id]!} />
            ) : null}
            {!showInside && COUPLETS[hall.id] ? (
              <>
                <span className={`couplet right ${COUPLET_TONE[hall.id] || ''}`} tabIndex={0}>
                  {[...COUPLETS[hall.id]!.upper].map((ch, index) => <i key={index}>{ch}</i>)}
                  <em className="zoom">{COUPLETS[hall.id]!.upper}</em>
                </span>
                <span className={`couplet left ${COUPLET_TONE[hall.id] || ''}`} tabIndex={0}>
                  {[...COUPLETS[hall.id]!.lower].map((ch, index) => <i key={index}>{ch}</i>)}
                  <em className="zoom">{COUPLETS[hall.id]!.lower}</em>
                </span>
              </>
            ) : null}
            {!showInside && SIDE_COUPLETS[hall.id] ? (
              <>
                <span className={`couplet flank right ${COUPLET_TONE[hall.id] || ''}`} tabIndex={0}>
                  {[...SIDE_COUPLETS[hall.id]!.upper].map((ch, index) => <i key={index}>{ch}</i>)}
                  <em className="zoom">{SIDE_COUPLETS[hall.id]!.upper}</em>
                </span>
                <span className={`couplet flank left ${COUPLET_TONE[hall.id] || ''}`} tabIndex={0}>
                  {[...SIDE_COUPLETS[hall.id]!.lower].map((ch, index) => <i key={index}>{ch}</i>)}
                  <em className="zoom">{SIDE_COUPLETS[hall.id]!.lower}</em>
                </span>
              </>
            ) : null}
            {!showInside && hall.paper ? (
              <>
                <button className="burner burner-left" type="button" onClick={() => setYardRite('paper')} aria-label="烧纸祈福">
                  <PaperFurnace />
                  <span className="tip">化宝炉</span>
                </button>
                <button className="burner burner-right" type="button" onClick={() => setYardRite('paper')} aria-label="烧纸祈福">
                  <PaperFurnace />
                  <span className="tip">化宝炉</span>
                </button>
              </>
            ) : null}
            {!showInside && hall.incense ? <YardCenser burn={hallBurn} onOpen={() => setYardRite('incense')} /> : null}
            {hall.id === 'tower' ? (
              <>
                <DoorHit side="tower" label="入塔供奉" sign="入塔" onClick={() => setPanel('shrine')} />
                <button className="pray-hit" type="button" onClick={() => setYardRite('pray')} aria-label="双手合十祈福">
                  <span className="tip">合十祈福</span>
                </button>
              </>
            ) : scene.inside && !showInside ? (
              <>
                <DoorHit side="left" label={`左侧门${entryAction}`} sign={entryAction} onClick={enterSide} />
                <DoorHit side="right" label={`右侧门${entryAction}`} sign={entryAction} onClick={enterSide} />
                {frontOpen ? (
                  <DoorHit side="center" label={`正门${entryAction}`} sign={entryAction} onClick={enterSide} />
                ) : (
                  <DoorHit side="center" label="正门不能进" onClick={() => setDoorNote('正门不能进，请从左右侧门进殿。')} />
                )}
              </>
            ) : null}
            {showInside ? (
              <WalkHit dir="back" label="回到院里" onClick={() => { setEntered(false); setPanel(null); setKneelSeat(null); setDoorNote(''); }} />
            ) : hall.id === 'pool' ? (
              <>
                <WalkHit dir="back" label={backName(hall.id)} onClick={() => walkBack(hall.id)} />
                <WalkHit
                  dir={nextHall(hall.id) ? 'ahead' : 'leave'}
                  label={aheadName(hall.id) === '出寺' ? '出寺' : `往${aheadName(hall.id)}`}
                  onClick={() => walkOn(hall.id)}
                />
              </>
            ) : (
              <>
                <WalkHit dir="back" label={backName(hall.id)} onClick={() => walkBack(hall.id)} />
                <WalkHit
                  dir={nextHall(hall.id) ? 'ahead' : 'leave'}
                  label={aheadName(hall.id) === '出寺' ? '出寺' : `往${aheadName(hall.id)}`}
                  onClick={() => walkOn(hall.id)}
                />
              </>
            )}
            <WaysHit onClick={openMap} />
            {hall.id === 'office' && showInside ? (
              <>
                <button className="counter-hit" type="button" onClick={() => setPanel('shop')} aria-label="到柜前兑换">
                  <span className="tip">兑换供养</span>
                </button>
              </>
            ) : null}
            {hall.id === 'pool' ? (
              <button className="pool-hit" type="button" onClick={() => setPanel('wish')} aria-label="系红绸许愿">
                <span className="tip">系红绸</span>
              </button>
            ) : null}
            {hall.id === 'library' && showInside ? (
              <button className="table-hit" type="button" onClick={() => setPanel('read')} aria-label="坐下读经">
                <span className="tip">读心经</span>
              </button>
            ) : null}
            {hall.id === 'dizang' && showInside ? (
              <button className="desk-hit" type="button" onClick={() => setPanel('memorial')} aria-label="往生牌">
                <span className="tip">往生牌</span>
              </button>
            ) : null}
            {hall.incense && showInside && !bowed.includes(hall.id) ? (
              <>
                <button className="cushion-hit cushion-left" type="button" aria-label="左垫" onClick={() => {
                  if (!offered.includes(hall.id)) { setDoorNote('先在院里把香上完'); return; }
                  setKneelSeat('left');
                }}><span className="tip">左垫</span></button>
                <button className="cushion-hit cushion-center" type="button" aria-label="住持垫" onClick={() => setDoorNote('正中是住持的位子')}><span className="tip">住持</span></button>
                <button className="cushion-hit cushion-right" type="button" aria-label="右垫" onClick={() => {
                  if (!offered.includes(hall.id)) { setDoorNote('先在院里把香上完'); return; }
                  setKneelSeat('right');
                }}><span className="tip">右垫</span></button>
              </>
            ) : null}
            {hall.back && showInside ? (
              <button className="inquiry-hit" type="button" onClick={() => {
                if (!offered.includes(hall.id)) { setDoorNote(`先完成这一炉香，再向${hall.back!.name}问讯`); return; }
                setPanel('inquiry');
              }} aria-label={`问讯${hall.back.name}`}>
                <span className="tip">背面 · {hall.back.name}</span>
              </button>
            ) : null}
            {hall.id === 'tower' && yardRite === 'pray' ? (
              <div className="rite-layer">
                <TowerPrayer visitor={visitor} onLeave={() => setYardRite(null)} />
              </div>
            ) : null}
            {hall.incense && showInside && (kneelSeat || bowed.includes(hall.id)) ? (
              <div className="rite-layer">
                <HallRite
                  key={`${hall.id}-${kneelSeat || 'done'}`}
                  hall={hall.id}
                  visitor={visitor}
                  offered={offered.includes(hall.id)}
                  already={bowed.includes(hall.id)}
                  startSeat={kneelSeat}
                  onDone={() => {
                    const nextBowed = bowed.includes(hall.id) ? bowed : [...bowed, hall.id];
                    saveBowed(nextBowed);
                    setBowed(nextBowed);
                    setKneelSeat(null);
                  }}
                />
              </div>
            ) : null}
            {panel === 'shop' && hall.id === 'office' ? (
              <ScenePanel title="客堂兑换" onClose={() => setPanel(null)}>
                <Office bag={bag} busy={busy} loggedIn={Boolean(session?.user)} offline={offline} onBuy={buy} onLogin={onLogin} onCheckin={onCheckin} book={book} onEnshrine={(id) => {
                  const next = { ...book, figures: book.figures.includes(id) ? book.figures : [...book.figures, id] };
                  write(next);
                }} onUse={useGoods} />
              </ScenePanel>
            ) : null}
            {panel === 'wish' && hall.id === 'pool' ? (
              <ScenePanel title="许愿池" onClose={() => setPanel(null)}>
                <WishPool
                  book={book}
                  hasRibbon={count('ribbon') > 0}
                  loggedIn={Boolean(session?.user)}
                  onLogin={onLogin}
                  onShop={() => { setPanel(null); setPlace('office'); setEntered(true); }}
                  onUse={useGoods}
                  onSave={write}
                />
              </ScenePanel>
            ) : null}
            {panel === 'memorial' && hall.id === 'dizang' ? (
              <ScenePanel title="往生牌" onClose={() => setPanel(null)}>
                <MemorialDesk
                  book={book}
                  hasTablet={count('memorial') > 0}
                  hasPaper={count('paper') > 0}
                  loggedIn={Boolean(session?.user)}
                  onLogin={onLogin}
                  onShop={() => { setPanel(null); setPlace('office'); setEntered(true); }}
                  onUse={useGoods}
                  onSave={write}
                />
              </ScenePanel>
            ) : null}
            {panel === 'read' && hall.id === 'library' ? (
              <ScenePanel title="心经" onClose={() => setPanel(null)}>
                <Library compact />
              </ScenePanel>
            ) : null}
            {panel === 'inquiry' && hall.back ? (
              <ScenePanel title={`背面 · ${hall.back.name}`} onClose={() => setPanel(null)}>
                <Inquiry back={hall.back} />
              </ScenePanel>
            ) : null}
            {error ? <p className="error">{error}</p> : null}
            <p className="scene-caption">{doorNote || (kneelingOpen && !kneelSeat ? '跪拜还没有礼毕。选左右坐垫。' : yardCaption)}</p>
          </figure>
          </ScenePan>
        ) : null}
        {scene ? (
          <SceneDock
            actions={[
              ...(showInside
                ? [{ label: '回到院里', onClick: () => { setEntered(false); setPanel(null); setKneelSeat(null); setDoorNote(''); } }]
                : [
                    ...(scene.inside ? [{ label: frontOpen ? entryAction : '侧门入殿', onClick: enterSide, primary: true }] : []),
                    { label: backName(hall.id), onClick: () => walkBack(hall.id) },
                    {
                      label: aheadName(hall.id) === '出寺' ? '出寺' : `往${aheadName(hall.id)}`,
                      onClick: () => walkOn(hall.id),
                      primary: !scene.inside && hall.id !== 'tower',
                    },
                  ]),
              ...(!showInside && hall.incense ? [{ label: '上香', onClick: () => setYardRite('incense') }] : []),
              ...(!showInside && hall.paper ? [{ label: '烧纸', onClick: () => setYardRite('paper') }] : []),
              ...(hall.id === 'tower' ? [{ label: '合十祈福', onClick: () => setYardRite('pray') }, { label: '入塔供奉', onClick: () => setPanel('shrine'), primary: true }] : []),
              ...(hall.id === 'office' && showInside ? [{ label: '兑换供养', onClick: () => setPanel('shop') }] : []),
              ...(hall.id === 'pool' ? [{ label: '系红绸', onClick: () => setPanel('wish') }] : []),
              ...(hall.id === 'library' && showInside ? [{ label: '读心经', onClick: () => setPanel('read') }] : []),
              ...(hall.id === 'dizang' && showInside ? [{ label: '往生牌', onClick: () => setPanel('memorial') }] : []),
              { label: '快速到达', onClick: openMap },
            ]}
          />
        ) : null}
      </article>
    </section>
  );
}

function Office({
  bag,
  busy,
  loggedIn,
  offline,
  onBuy,
  onLogin,
  onCheckin,
  book,
  onEnshrine,
  onUse,
}: {
  bag: { id: string; name: string; coins: number; count: number }[];
  busy: boolean;
  loggedIn: boolean;
  offline: boolean;
  onBuy: (id: string) => void;
  onLogin: () => void;
  onCheckin: () => void;
  book: Book;
  onEnshrine: (id: string) => void;
  onUse: (id: string) => Promise<void>;
}) {
  return (
    <div>
      {offline ? <p className="error">账户服务没连上，兑换先停着。藏经阁和逛殿还可以。</p> : null}
      {!loggedIn ? <button className="primary" type="button" onClick={onLogin}>登录后兑换</button> : null}
      <ul className="goods">
        {bag.map((item) => (
          <li key={item.id}>
            <span>{item.name}<small>{item.coins} 金币 · 背包 {item.count}</small></span>
            <button className="primary" type="button" disabled={busy || !loggedIn} onClick={() => onBuy(item.id)}>兑换</button>
          </li>
        ))}
      </ul>
      <button className="ghost" type="button" onClick={onCheckin}>去签到</button>
      <h2>我的佛龛</h2>
      <p className="hint">小佛像请入佛龛后只在这里看见。文昌和财神不做成佛像。</p>
      <div className="actions">
        {bag.filter((item) => item.id.startsWith('figure-') && item.count > 0).map((item) => (
          <button
            key={item.id}
            className="ghost"
            type="button"
            onClick={async () => {
              await onUse(item.id);
              onEnshrine(item.name);
            }}
          >
            请{item.name}
          </button>
        ))}
      </div>
      <ul>{book.figures.map((name) => <li key={name}>{name}</li>)}</ul>
    </div>
  );
}

function Library({ compact = false }: { compact?: boolean }) {
  const articles = compact ? ARTICLES.filter((item) => item.title === '心经') : ARTICLES;
  const [open, setOpen] = useState(articles[0].title);
  const article = articles.find((item) => item.title === open) ?? articles[0];
  return (
    <div className="temple-about">
      {compact ? null : (
        <div className="guide-slips">
          {articles.map((item) => (
            <button key={item.title} className={item.title === open ? 'on' : ''} type="button" onClick={() => setOpen(item.title)}>
              {item.title}
            </button>
          ))}
        </div>
      )}
      <h2>{article.title}</h2>
      <p>{article.body}</p>
    </div>
  );
}

function Inquiry({ back }: { back: { id: string; name: string; mantra: string; seek: string } }) {
  const [bowed, setBowed] = useState(false);
  return (
    <div className="inquiry">
      <img src={BACK_SCENES[back.id] || ''} alt={back.name} />
      <p className="mantra">{back.mantra}</p>
      <p>{back.seek}</p>
      {bowed ? <p className="hint">已问讯。</p> : <button className="rite-act" type="button" onClick={() => setBowed(true)}>向前问讯</button>}
    </div>
  );
}

function MemorialDesk({
  book,
  hasTablet,
  hasPaper,
  loggedIn,
  onLogin,
  onShop,
  onUse,
  onSave,
}: {
  book: Book;
  hasTablet: boolean;
  hasPaper: boolean;
  loggedIn: boolean;
  onLogin: () => void;
  onShop: () => void;
  onUse: (id: string) => Promise<void>;
  onSave: (book: Book) => void;
}) {
  const [form, setForm] = useState({ relation: '母亲', name: '', prayer: '愿仗地藏愿力，离苦得安' });
  const [letter, setLetter] = useState('');
  const [picked, setPicked] = useState(book.memorials[0]?.id ?? '');
  const [localError, setLocalError] = useState('');

  return (
    <div>
      <h2>往生牌</h2>
      <p className="hint">只供已故的人。寄语送出后是「已记下，托地藏转达」，没有回信。</p>
      {localError ? <p className="error">{localError}</p> : null}
      <form className="stack" onSubmit={async (event) => {
        event.preventDefault();
        if (!loggedIn) return onLogin();
        if (!hasTablet) return onShop();
        if (!form.name.trim()) return setLocalError('姓名要填写');
        if (book.memorials.length >= 20) return setLocalError('往生牌最多 20 条');
        try {
          await onUse('memorial');
        } catch (reason) {
          setLocalError(reason instanceof Error ? reason.message : '牌没有立上');
          return;
        }
        const id = `${Date.now()}`;
        onSave({ ...book, memorials: [...book.memorials, { id, ...form, name: form.name.trim() }] });
        setPicked(id);
        setForm({ ...form, name: '' });
      }}>
        <label className="field"><span>称谓</span>
          <select value={form.relation} onChange={(event) => setForm({ ...form, relation: event.target.value })}>
            {DEAD_RELATIONS.map((item) => <option key={item}>{item}</option>)}
          </select>
        </label>
        <label className="field"><span>姓名</span>
          <input maxLength={20} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
        </label>
        <label className="field"><span>安魂语</span>
          <input maxLength={40} value={form.prayer} onChange={(event) => setForm({ ...form, prayer: event.target.value })} />
        </label>
        <button className="primary" type="submit">{hasTablet ? '立往生牌' : '去客堂换往生牌'}</button>
      </form>
      <ul>
        {book.memorials.map((item) => <li key={item.id}><button type="button" className="ghost" onClick={() => setPicked(item.id)}>{item.relation} {item.name}</button></li>)}
      </ul>
      {picked ? (
        <form className="stack" onSubmit={(event) => {
          event.preventDefault();
          if (!letter.trim()) return;
          onSave({ ...book, letters: [{ id: `${Date.now()}`, memorialId: picked, body: letter.trim(), at: new Date().toISOString() }, ...book.letters] });
          setLetter('');
        }}>
          <label className="field"><span>寄语，最多 200 字</span>
            <textarea maxLength={200} value={letter} onChange={(event) => setLetter(event.target.value)} />
          </label>
          <button className="primary" type="submit">托地藏转达</button>
          <button className="ghost" type="button" onClick={async () => {
            if (!hasPaper) return onShop();
            await onUse('paper');
            onSave({ ...book, rites: [{ id: `${Date.now()}`, hall: '地藏殿纸钱', incense: '纸钱', wish: book.memorials.find((item) => item.id === picked)?.name || '', at: new Date().toISOString() }, ...book.rites] });
          }}>给这条牌供一份纸钱</button>
          <ul>
            {book.letters.filter((item) => item.memorialId === picked).map((item) => (
              <li key={item.id}>{item.body} · 已记下，托地藏转达</li>
            ))}
          </ul>
        </form>
      ) : null}
    </div>
  );
}

function WishPool({
  book,
  hasRibbon,
  loggedIn,
  onLogin,
  onShop,
  onUse,
  onSave,
}: {
  book: Book;
  hasRibbon: boolean;
  loggedIn: boolean;
  onLogin: () => void;
  onShop: () => void;
  onUse: (id: string) => Promise<void>;
  onSave: (book: Book) => void;
}) {
  const [kind, setKind] = useState<string>(WISH_KINDS[0]);
  const [body, setBody] = useState('');
  const [open, setOpen] = useState(false);
  const [localError, setLocalError] = useState('');

  return (
    <div>
      <form className="stack" onSubmit={async (event) => {
        event.preventDefault();
        setLocalError('');
        if (!loggedIn) return onLogin();
        if (!hasRibbon) return onShop();
        if (!body.trim()) return setLocalError('愿望要写');
        try {
          await onUse('ribbon');
        } catch (reason) {
          setLocalError(reason instanceof Error ? reason.message : '红绸没有系上');
          return;
        }
        onSave({
          ...book,
          wishes: [{ id: `${Date.now()}`, kind, body: body.trim(), public: open, done: false, at: new Date().toISOString() }, ...book.wishes],
        });
        setBody('');
      }}>
        <label className="field"><span>类别</span>
          <select value={kind} onChange={(event) => setKind(event.target.value)}>
            {WISH_KINDS.map((item) => <option key={item}>{item}</option>)}
          </select>
        </label>
        <label className="field"><span>愿望，最多 80 字</span>
          <textarea maxLength={80} value={body} onChange={(event) => setBody(event.target.value)} />
        </label>
        <label className="check"><input type="checkbox" checked={open} onChange={(event) => setOpen(event.target.checked)} /> 公开。别人只看见红绸、类别和正文</label>
        {localError ? <p className="error">{localError}</p> : null}
        <button className="primary" type="submit">{hasRibbon ? '系上红绸' : '去客堂换红绸'}</button>
      </form>
      <h2>红绸</h2>
      <ul className="ribbons">
        {book.wishes.map((item) => (
          <li key={item.id}>
            <span>{item.kind} · {item.body}{item.done ? ' · 已还愿' : ''}</span>
            {!item.done ? <button className="ghost" type="button" onClick={() => onSave({ ...book, wishes: book.wishes.map((wish) => wish.id === item.id ? { ...wish, done: true } : wish) })}>还愿</button> : null}
          </li>
        ))}
      </ul>
    </div>
  );
}
