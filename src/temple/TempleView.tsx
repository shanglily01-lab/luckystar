import {Attendants} from './Attendants';
import {Library, Inquiry, MemorialDesk, WishPool} from './DevotionPanels';
import {Plaque,WalkHit,WaysHit,ScenePan,SceneDock,DoorHit,MainAction,ScenePanel,StageFill,BurnNotices} from './SceneControls';
import {Breeze,Pond} from './Environment';
import { useAmbience,useHallSound } from './HallSound';
import { HallGuide } from './HallGuide';
import { Inventory, QuickShop, type Trip } from './Inventory';
import { Altar, clearAltar } from './Altar';
import { NightLights } from './NightLights';
import { Censer, PaperFurnace } from './Vessels';
import { sceneImage } from './images';
import { lazy, useCallback, useEffect, useState } from 'react';
import { useAuth } from '../auth';
import type { Profile } from '../types';
import { entryLabel, hallOf, nextHall, prevHall, type HallId } from './catalog';
import { loadBook, saveBook, type Book } from './records';
import { VisitorNeedProfile, VisitorWash } from './VisitorPresence';
import { HallRite } from './HallRite';
import { PaperRite, TowerPrayer, YardRite } from './Rite';
import { BURN_MS, burnState, clearBowed, clearBurns, loadBowed, loadBurns, loadNoticed, markBurn, markNoticed, saveBowed, type BurnMap } from './burn';
import { visitorFromProfile } from './visitor';
import { Panorama } from './Panorama';
import { approachRoad, hallLabel, parseRoad, roadPlace, roadScene, type Place } from './roads';

const ShrineTower = lazy(()=>import('./ShrineTower').then(m=>({default:m.ShrineTower})));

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

function YardCenser({ burn, count, onOpen }: { count:number;burn: 'none' | 'lit' | 'spent'; onOpen: () => void }) {
  return (
    <button className="yard-censer-wrap" type="button" onClick={onOpen} aria-label="焚香祈福">
      <Censer burn={burn} count={count} />
      <span className="tip">焚香祈福</span>
    </button>
  );
}

export function TempleView({
  profile,
  onLogin,
  onAccount,
  onCheckin,
  trip, onArrive,
  entranceCount,
  homeKey = 0,
}: {
  profile: Profile | null;
  onLogin: () => void;
  onAccount: () => void;
  onCheckin: () => void;
  trip?: Trip | null;
  onArrive?: () => void;
  entranceCount: number;
  homeKey?: number;
}) {
  const { session, consumeTemple } = useAuth();
  const [place, setPlace] = useState<Place>('map');
  const [mapFrom, setMapFrom] = useState<Place>('map');
  const uid=session?.user?.id??'guest';
  const [book, setBook] = useState<Book>(() => loadBook(uid));
  function track(action:'visit'|'bow'){
    if(uid==='guest'||!(place in SCENES)) return;
    void fetch('/api/hall',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({hall:place,action,userId:uid})}).catch(()=>{});
  }
  useEffect(()=>{track('visit')},[place]);
  const visitor = visitorFromProfile(profile);
  const [washed, setWashed] = useState(() => sessionStorage.getItem('luckystar.washed.'+uid) === '1');
  const [washing, setWashing] = useState(false);
  const [offered,setOffered]=useState<string[]>(()=>{
    try{const values=JSON.parse(sessionStorage.getItem('luckystar.offered.'+uid)||'[]');return Array.isArray(values)?values:[]}
    catch{return []}
  });
  const [bowed, setBowed] = useState<string[]>(() => loadBowed(uid));
  const [burns, setBurns] = useState<BurnMap>(() => loadBurns(uid));
  const [noticed, setNoticed] = useState<string[]>(() => loadNoticed(uid));
  const [now, setNow] = useState(() => Date.now());
  const [destination, travel] = useState<Trip | null>(trip ?? null);
  const [needed, setNeeded] = useState<string[]>([]);
  const [focus, setFocus] = useState('');
  const [entered, setEntered] = useState(false);
  const [doorNote, setDoorNote] = useState('');
  const [yardRite, setYardRite] = useState<'incense' | 'paper' | 'pray' | null>(null);
  const [guideOpen, setGuideOpen] = useState(false);
  const [memorialId, setMemorialId] = useState('');
  const [panel, setPanel] = useState<'guide' | 'altar' | 'shop' | 'ways' | 'wish' | 'memorial' | 'inquiry' | 'read' | 'shrine' | null>(null);
  const [kneelSeat, setKneelSeat] = useState<'left' | 'right' | null>(null);
  const insideId = entered && place in SCENES && SCENES[place as HallId]?.inside ? place as HallId : null;
  useAmbience(washing?'water':panel==='read'?'pages':place==='pool'?'pool':place==='map'||place==='path'||parseRoad(place)?'wind':null);
  useHallSound(place==='path'&&!washing?'gate':panel==='shrine' ? 'tower' : kneelSeat || yardRite ? null : insideId);
  const [mark, setMark] = useState('');
  const date = new Date(now).toDateString();
  useEffect(() => {
    if (place !== 'path') return;
    let active = true;
    import('./lunarMark').then(({ lunarMark }) => {
      if (active) setMark(lunarMark());
    }).catch(() => { if (active) setMark(''); });
    return () => { active = false; };
  }, [date, place]);
  useEffect(()=>{
    const road=parseRoad(place);
    if(!road||document.documentElement.dataset.quality==='low')return;
    const src=SCENES[road.to]?.cover;
    if(!src)return;
    const timer=setTimeout(()=>{
      const img=new Image();
      img.fetchPriority='low'; Object.assign(img,sceneImage(src));
    },420);
    return ()=>clearTimeout(timer);
  },[place]);
  const bag = session?.bag ?? [];

  useEffect(() => {
    setEntered(false);
    setNeeded([]);
    setGuideOpen(false);
    setMemorialId('');
    setDoorNote('');
    setFocus('');
    setWashing(false);
    setYardRite(null);
    setPanel(null);
    setKneelSeat(null);
  }, [place]);

  useEffect(() => {
    if (!homeKey || trip) return;
    travel(null);
    setMapFrom('map');
    setPlace('map');
  }, [homeKey]);

  // Wake only for an expiry or a change of date, including after backgrounding.
  useEffect(() => {
    const midnight = new Date(now);
    midnight.setHours(24, 0, 0, 0);
    const deadlines = [
      ...Object.values(burns).map(at => at + BURN_MS),
      ...(session?.lights ?? []).map(light => Date.parse(light.until!)),
      ...book.shrines.map(shrine => Date.parse(shrine.until)),
    ];
    const next = deadlines.reduce((min, at) => at > now && at < min ? at : min, midnight.getTime());
    const refresh = () => setNow(Date.now());
    const timer = window.setTimeout(refresh, Math.max(1, next - Date.now()));
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [now, burns, session?.lights, book.shrines]);

  useEffect(() => {
    if (!destination) return;
    if (!visitor) { onArrive?.(); travel(null); onAccount(); return; }
    if (!washed) {
      onArrive?.();
      setPlace('path');
      setDoorNote('请先于净手钵前净手，再往'+hallOf(destination.hall).name+'。');
      return;
    }
    const {hall,item} = destination;
    if (place !== hall) { setPlace(hall); return; }
    onArrive?.();
    travel(null);
    setFocus(item);
    setDoorNote('');
    setPanel(null);
    setYardRite(null);
    setEntered(item==='memorial' || item==='shop' || (hall!=='pool' && !!bag.find(g=>g.id===item && g.kind==='offer')));
    if (item==='incense' || item==='sandal') openIncense();
    else if (item==='paper') openFurnace();
    else if (item==='ribbon') setPanel('wish');
    else if (item==='memorial' || item==='shop') setPanel(item);
    else setPanel('altar');
  }, [place, destination, washed]);

  function openFurnace(id = '') {
    setMemorialId(id);
    setPanel(null);
    setYardRite('paper');
    if (washed && !count('paper')) setNeeded(['paper']);
  }

  function openIncense() {
    setYardRite('incense');
    if (washed && !offered.includes(place) && !count('incense') && !count('sandal')) {
      setNeeded(['incense','sandal']);
    }
  }

  const quickShop = needed.length > 0 && <QuickShop ids={needed}
    onTravel={travel} onLogin={onLogin} onCheckin={onCheckin}
    onClose={id=>{
      setNeeded([]);
      if (id && yardRite==='incense') setFocus(id);
    }} />;


  const finishWash = useCallback(() => {
    sessionStorage.setItem('luckystar.washed.'+uid, '1');
    setWashed(true);
    setWashing(false);
  }, [uid]);

  function write(next: Book) {
    setBook(next);
    try{ saveBook(next,uid) }
    catch{ setDoorNote('本机存储空间不足，本次记录未保存，请勿重复消耗供品。') }
  }

  function requestProfile() {
    if (session?.user) onAccount();
    else onLogin();
  }

  function wash() {
    if (!visitor) return requestProfile();
    if (washed || washing) return;
    setDoorNote('');
    setWashing(true);
  }

  function leave() {
    clearAltar(session?.user?.id ?? '');
    travel(null);
    onArrive?.();
    sessionStorage.removeItem('luckystar.washed.'+uid);
    sessionStorage.removeItem('luckystar.offered.'+uid);
    clearBurns(uid);
    clearBowed(uid);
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

  async function useGoods(id: string) {
    if (!session?.user) {
      onLogin();
      throw new Error('请先登录');
    }
    await consumeTemple(id, place);
  }

  function walkOn(id: HallId) {
    if (!visitor) return requestProfile();
    setEntered(false);
    setGuideOpen(false);
    setMemorialId('');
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
    if (!visitor) return requestProfile();
    if (!washed) {
      setDoorNote('请先于左侧净手钵前净手。');
      return;
    }
    setPlace(roadPlace('gate', 'office'));
  }

  function openMap() {
    travel(null);
    onArrive?.();
    setMapFrom(place === 'map' ? mapFrom : place);
    setYardRite(null);
    setPanel(null);
    setPlace('map');
  }

  function closeMap() {
    setPlace(mapFrom === 'map' ? 'map' : mapFrom);
  }

  function goHall(id: HallId) {
    if (!visitor) return requestProfile();
    setEntered(false);
    setGuideOpen(false);
    setMemorialId('');
    setDoorNote('');
    setYardRite(null);
    setPanel(null);
    setKneelSeat(null);
    if (id !== 'gate' && !washed) {
      setPlace('path');
      setDoorNote('请先于左侧净手钵前净手。');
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
        <BurnNotices halls={spentHalls} onAck={(id) => setNoticed(markNoticed(uid,id))} />
        {!visitor && <VisitorNeedProfile loggedIn={Boolean(session?.user)} onFill={session?.user ? onAccount : onLogin} />}
        {washing && visitor ? <VisitorWash visitor={visitor} onDone={finishWash} onCancel={() => setWashing(false)} /> : null}
        <ScenePan watch="gate" title="山門" entrances={washed ? <MainAction label="入寺 · 往客堂" onClick={enterFromGate} /> : visitor && !washing && <MainAction label="净手" onClick={wash} />} note={hallOf('gate').note} etiquette={hallOf('gate').etiquette}>
        <figure className="scene scene-gate">
          <img className="facade" {...sceneImage('/temple/gate.jpg?v=12')} alt="棲雲寺" />
          <NightLights src={'/temple/gate.jpg?v=12'} />
          <Plaque text="棲雲寺" />
          <span className="couplet right tone-red" data-verse={COUPLETS.gate!.upper}>{[...COUPLETS.gate!.upper].map((ch,index)=><i key={index}>{ch}</i>)}</span>
          <span className="couplet left tone-red" data-verse={COUPLETS.gate!.lower}>{[...COUPLETS.gate!.lower].map((ch,index)=><i key={index}>{ch}</i>)}</span>
          <button className={washing ? 'wash-hit is-washing' : 'wash-hit'} type="button" onClick={wash} disabled={washing} aria-label="净手">
            <span className="tip">{washing ? '净手中' : washed ? '手已洗净' : '石盆净手'}</span>
          </button>
          <DoorHit side="left" label="入寺，前往客堂" onClick={enterFromGate} />
          <DoorHit side="center" label="入寺，前往客堂" onClick={enterFromGate} />
          <DoorHit side="right" label="入寺，前往客堂" onClick={enterFromGate} />
          <button className="notice-board" type="button" onClick={() => setPanel('guide')} aria-label="入寺须知">
            <span>入寺须知</span>
          </button>
          <WalkHit dir="leave" label="出寺" onClick={leave} />

          <WaysHit onClick={openMap} />
          <p className="scene-caption">
            {doorNote || (
              <>
                {mark ? `今日农历${mark}。` : ''}
                {!visitor ? '请先登录并登记香客资料，再净手入寺。' : washing ? '正在净手。' : washed ? '净手已毕，请入山门。' : '左侧净手，右侧可阅入寺须知。'}
              </>
            )}
          </p>
          {panel === 'guide' ? (
            <HallGuide initial="gate" onClose={() => setPanel(null)} />
          ) : null}
        </figure>
        </ScenePan>
        <SceneDock
          actions={[
            ...(!visitor && !session?.user ? [{label:'登录入寺',onClick:onLogin,primary:true}] : []),
            { label: '入寺须知', onClick: () => setPanel('guide') },
            { label: '出寺', onClick: leave },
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
        entranceCount={entranceCount}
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
        <BurnNotices halls={spentHalls} onAck={(id) => setNoticed(markNoticed(uid,id))} />
        {!visitor && <VisitorNeedProfile loggedIn={Boolean(session?.user)} onFill={session?.user ? onAccount : onLogin} />}
        <ScenePan watch={place} title={behind + ' · 往' + ahead}>
        <figure className={scene.src.includes('road-gate-office') ? 'scene scene-road scene-road-office' : 'scene scene-road'}>
          <img className="facade" {...sceneImage(scene.src)} alt={`${behind}通往${ahead}的山路`} />
          <NightLights src={scene.src} /><Breeze/>
          {scene.src.includes('road-gate-office') ? (
            <>
              <span className="couplet right tone-red" data-verse={'一径松风迎客履'}>{[...'一径松风迎客履'].map((ch,index)=><i key={index}>{ch}</i>)}</span>
              <span className="couplet left tone-red" data-verse={'三门云影入堂心'}>{[...'三门云影入堂心'].map((ch,index)=><i key={index}>{ch}</i>)}</span>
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
  const entryAction = entryLabel(hall.id);
  const hallBurn = burnState(burns[hall.id], now);

  const finished = bowed.includes(hall.id);
  const prayerHall = showInside && hall.incense;
  const exitLabel = entryAction.replace(/^入/, '出');
  function leaveHall() {
    setEntered(false);
    setPanel(null);
    setKneelSeat(null);
    setDoorNote('');
  }
  const nextName = aheadName(hall.id);
  const forward = { label:nextName==='出寺' ? nextName : '往'+nextName, onClick:()=>walkOn(hall.id) };
  const enter = { label:(frontOpen?'':'侧门')+entryAction, onClick:enterSide };
  function suggestedAction() {
    if (hall.id==='pool') return { label:'系红绸许愿', onClick:()=>setPanel('wish') };
    if (hall.id==='tower') return { label:'入塔', onClick:()=>setPanel('shrine') };
    if (!showInside) return finished ? forward : enter;
    if (hall.id==='office') return { label:'道具价目表', onClick:()=>setPanel('shop') };
    if (hall.id==='library') return { label:'恭阅心经', onClick:()=>setPanel('read') };
    return { label:'合掌礼拜', onClick:()=>chooseSeat('left') };
  }
  const mainAction = suggestedAction();
  const alternate = finished ? enter : forward;

  function chooseSeat(seat: 'left' | 'right') {
    setPanel(null);
    setKneelSeat(seat);
  }

  function inquire() {
    setPanel('inquiry');
  }

  function enterSide() {
    if (hall.id === 'office') setPanel('shop');
    setEntered(true);
    setDoorNote('');
  }

  if (yardRite === 'incense' && hall.incense) {
    return (
      <section className="temple is-stage is-rite">
        <StageFill src={scene?.cover || ''} />
        <BurnNotices halls={spentHalls} onAck={(id) => setNoticed(markNoticed(uid,id))} />
        {visitor ? null : <VisitorNeedProfile loggedIn={Boolean(session?.user)} onFill={session?.user ? onAccount : onLogin} />}
        {quickShop}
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
          preferred={focus}
          incenseCount={count('incense')}
          sandalCount={count('sandal')}
          onNeedWash={() => { setYardRite(null); setPlace('path'); }}
          onNeedShop={()=>setNeeded(['incense','sandal'])}
          onUse={useGoods}
          onLeave={() => setYardRite(null)}
          onWays={() => { setYardRite(null); openMap(); }}
          onDone={(incense, wish) => {
            const nextOffered = offered.includes(hall.id) ? offered : [...offered, hall.id];
            sessionStorage.setItem('luckystar.offered.'+uid, JSON.stringify(nextOffered));
            setOffered(nextOffered);
            setBurns(markBurn(uid,hall.id));
            write({
              ...book,
              rites: [{ id: `${Date.now()}`, hall: hall.name, incense, wish, at: new Date().toISOString() }, ...book.rites],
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
        <BurnNotices halls={spentHalls} onAck={(id) => setNoticed(markNoticed(uid,id))} />
        {visitor ? null : <VisitorNeedProfile loggedIn={Boolean(session?.user)} onFill={session?.user ? onAccount : onLogin} />}
        {quickShop}
        <PaperRite
          key={`${hall.id}-paper`}
          memorials={hall.id==='dizang' ? book.memorials : []}
          initialId={memorialId}
          hallId={hall.id}
          hallName={hall.name}
          plaque={PLAQUES[hall.id]}
          cover={scene?.cover || ''}
          prayer={hall.prayer}
          washed={washed}
          paperCount={count('paper')}
          onNeedWash={() => { setYardRite(null); setPlace('path'); }}
          onNeedShop={()=>setNeeded(['paper'])}
          onUse={useGoods}
          onLeave={recipient => {
            setYardRite(null);
            if (memorialId && recipient) setMemorialId(recipient);
            if (memorialId) setPanel('memorial');
          }}
          onDone={(wish, recipient) => {
            write({
              ...book,
              rites: [{ id: `${Date.now()}`, hall: hall.name, memorialId: recipient || undefined, incense: '纸钱', wish, at: new Date().toISOString() }, ...book.rites],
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
      hasTicket={false}
      onClose={() => setPanel(null)}
      onLogin={onLogin}
      onUse={useGoods}
      onSave={write}
    />;
  }

  const yardCaption = hall.id === 'office'
    ? (showInside ? '轻触柜台，可再阅道具价目表。' : '由任一门入客堂，阅览道具价目表。')
    : hall.id === 'library'
      ? (showInside ? '轻触书案，恭阅经文。' : '诸门皆通，可入阁阅经。')
      : hall.id === 'pool'
        ? '池畔系绸，书愿践愿。'
        : hall.id === 'tower'
          ? '塔前合掌祈愿，入塔瞻礼佛龛。'
        : hall.incense && !showInside
            ? (offered.includes(hall.id)
              ? (hallBurn === 'spent' ? '供香已尽，请由侧门'+entryAction+'。' : '上香已毕，请由侧门'+entryAction+'。')
              : '可直接由侧门'+entryAction+'礼拜，拈香随愿。')
            : hall.incense && showInside
              ? (finished ? '三礼已毕，可静心回向，亦可再行礼拜。' : '请择左右拜垫，合掌礼拜。')
              : hall.seek;

  return (
    <section className="temple is-stage">
      <StageFill src={picture || scene?.cover || ''} />
      <BurnNotices halls={spentHalls} onAck={(id) => setNoticed(markNoticed(uid,id))} />
      {!visitor && <VisitorNeedProfile loggedIn={Boolean(session?.user)} onFill={session?.user ? onAccount : onLogin} />}
      {washing && visitor && hall.id === 'gate' ? <VisitorWash visitor={visitor} onDone={finishWash} onCancel={() => setWashing(false)} /> : null}
      {kneelSeat && prayerHall && (
        <HallRite hall={hall} visitor={visitor} seat={kneelSeat} onSeat={chooseSeat} photo={picture!}
          onCancel={()=>setKneelSeat(null)}
          onDone={wish=>{
            track('bow');
            write({...book,rites:[{id:String(Date.now()),hall:hall.name,incense:'合掌礼拜',wish,at:new Date().toISOString()},...book.rites]});
            setKneelSeat(null);
            setDoorNote('');
            if (!finished) {
              const next = [...bowed, hall.id];
              setBowed(next);
              saveBowed(uid,next);
            }
          }} />
      )}
      {quickShop}
      <article className={scene ? 'hall scene-hall' : 'hall'}>
        {scene ? (
          <ScenePan key={picture} title={hall.name} focus={hall.focus}
            entrances={prayerHall ? (
              <nav className="entrances hall-actions" aria-label="殿内参礼">
                <button type="button" className="entry-sign" data-primary={!finished} onClick={mainAction.onClick}>
                  {mainAction.label}
                </button>
                <button type="button" className="entry-sign" data-primary={finished} onClick={leaveHall}>
                  {exitLabel}
                </button>
              </nav>
            ) : !panel && <MainAction {...mainAction} />}
            note={showInside ? hall.imageMeaning : hall.note} etiquette={hall.etiquette} watch={`${hall.id}:${showInside ? 'in' : 'yard'}`}>
          <figure className={`scene scene-${hall.id}${showInside ? ' is-inside' : ''}`}>
            <img className={showInside ? 'inside' : 'facade'} {...sceneImage(picture || '')} alt={hall.name} />
            <NightLights src={picture || ''} />
            {showInside&&picture&&<Attendants hall={hall.id} photo={picture} interactive={!panel&&!guideOpen}/> }
            {hall.id==='pool'&&<Pond/>}
            {!panel && <button type="button" className="ways-hit guide-open" onClick={()=>setGuideOpen(true)}>参礼导览</button>}
            {guideOpen && <HallGuide initial={hall.id} onClose={()=>setGuideOpen(false)} />}
            {(!showInside || hall.id === 'office') && PLAQUES[hall.id] ? (
              <Plaque text={PLAQUES[hall.id]!} />
            ) : null}
            {!showInside && COUPLETS[hall.id] ? (
              <>
                <span className={`couplet right ${COUPLET_TONE[hall.id] || ''}`} data-verse={COUPLETS[hall.id]!.upper}>{[...COUPLETS[hall.id]!.upper].map((ch,index)=><i key={index}>{ch}</i>)}</span>
                <span className={`couplet left ${COUPLET_TONE[hall.id] || ''}`} data-verse={COUPLETS[hall.id]!.lower}>{[...COUPLETS[hall.id]!.lower].map((ch,index)=><i key={index}>{ch}</i>)}</span>
              </>
            ) : null}
            {!showInside && SIDE_COUPLETS[hall.id] ? (
              <>
                <span className={`couplet flank right ${COUPLET_TONE[hall.id] || ''}`} data-verse={SIDE_COUPLETS[hall.id]!.upper}>{[...SIDE_COUPLETS[hall.id]!.upper].map((ch,index)=><i key={index}>{ch}</i>)}</span>
                <span className={`couplet flank left ${COUPLET_TONE[hall.id] || ''}`} data-verse={SIDE_COUPLETS[hall.id]!.lower}>{[...SIDE_COUPLETS[hall.id]!.lower].map((ch,index)=><i key={index}>{ch}</i>)}</span>
              </>
            ) : null}
            {!showInside && hall.paper ? (
              <>
                <button className="burner burner-left" type="button" onClick={() => openFurnace()} aria-label="化宝炉焚化纸钱">
                  <PaperFurnace />
                  <span className="tip">化宝炉</span>
                </button>
                <button className="burner burner-right" type="button" onClick={() => openFurnace()} aria-label="化宝炉焚化纸钱">
                  <PaperFurnace />
                  <span className="tip">化宝炉</span>
                </button>
              </>
            ) : null}
            {!showInside && hall.incense ? <YardCenser count={Math.max(1,session?.itemUses.filter(u=>u.hall===hall.id&&['incense','sandal'].includes(u.goodsId)&&Date.parse(u.at)>now-BURN_MS).length??0)} burn={hallBurn} onOpen={openIncense} /> : null}
            {hall.id === 'tower' ? (
              <>
                <DoorHit side="tower" label="入塔参观" onClick={() => setPanel('shrine')} />
                <button className="pray-hit" type="button" onClick={() => setYardRite('pray')} aria-label="双手合十祈福">
                  <span className="tip">合十祈福</span>
                </button>
              </>
            ) : scene.inside && !showInside ? (
              <>
                <DoorHit side="left" label={`左侧门${entryAction}`} onClick={enterSide} />
                <DoorHit side="right" label={`右侧门${entryAction}`} onClick={enterSide} />
                {frontOpen ? (
                  <DoorHit side="center" label={`正门${entryAction}`} onClick={enterSide} />
                ) : (
                  <DoorHit side="center" label={'请由侧门'+entryAction} onClick={() => setDoorNote('正门暂闭，请由左右侧门'+entryAction+'。')} />
                )}
              </>
            ) : null}
            {showInside ? (
              !prayerHall && <WalkHit dir="back" label={exitLabel} onClick={leaveHall} />
            ) : (
              <>
                <WalkHit dir="back" label={backName(hall.id)} onClick={() => walkBack(hall.id)} />
                <WalkHit dir="ahead" {...alternate} />
              </>
            )}
            <WaysHit onClick={openMap} />
            {hall.id === 'office' && showInside ? (
              <>
                <button className="counter-hit" type="button" onClick={() => setPanel('shop')} aria-label="到柜前兑换">
                  <span className="tip">道具价目表</span>
                </button>
              </>
            ) : null}
            {hall.id === 'pool' ? (
              <button className="pool-hit" type="button" onClick={() => setPanel('wish')} aria-label="系红绸许愿">
                <span className="tip">系红绸</span>
              </button>
            ) : null}
            {hall.id === 'library' && showInside ? (
              <button className="table-hit" type="button" onClick={() => setPanel('read')} aria-label="恭阅经文">
                <span className="tip">恭阅心经</span>
              </button>
            ) : null}
            {hall.id === 'dizang' && showInside ? (
              <button className="desk-hit" type="button" onClick={() => setPanel('memorial')} aria-label="往生牌">
                <span className="tip">往生牌</span>
              </button>
            ) : null}
            {prayerHall ? (
              <>
                <button className="cushion-hit cushion-left" type="button" aria-label="左垫" onClick={() => chooseSeat('left')}><span className="tip">左垫</span></button>
                <button className="cushion-hit cushion-center" type="button" aria-label="住持垫" onClick={() => setDoorNote('正中是住持的位子')}><span className="tip">住持</span></button>
                <button className="cushion-hit cushion-right" type="button" aria-label="右垫" onClick={() => chooseSeat('right')}><span className="tip">右垫</span></button>
              </>
            ) : null}
            {hall.back && showInside ? (
              <button className="inquiry-hit" type="button" onClick={inquire} aria-label={`问讯${hall.back.name}`}>
                <span className="tip">背面 · {hall.back.name}</span>
              </button>
            ) : null}
            {hall.id === 'tower' && yardRite === 'pray' ? (
              <TowerPrayer visitor={visitor} onLeave={() => setYardRite(null)} />
            ) : null}
            {((showInside && hall.incense) || hall.id==='pool') && <>
              <button className="supply-open" onClick={()=>{setFocus('menu');setPanel('altar')}}>{hall.id==='pool'?'点莲花灯':'供养'}</button>
              <Altar onDone={()=>setPanel(null)} key={hall.id} hall={hall.id} now={now} focus={panel==='altar'?focus:''} onLogin={onLogin} onShop={id=>setNeeded([id])}
                panel={(children)=><ScenePanel title="供养" onClose={()=>setPanel(null)}>{children}</ScenePanel>} />
            </>}
            {panel === 'shop' && hall.id === 'office' ? (
              <ScenePanel expandable title="客堂 · 道具价目表" onClose={() => setPanel(null)}>
                <Inventory initial="shop" onTravel={travel} onLogin={onLogin} onCheckin={onCheckin} />
              </ScenePanel>
            ) : null}
            {panel === 'wish' && hall.id === 'pool' ? (
              <ScenePanel title="许愿池" onClose={() => setPanel(null)}>
                <WishPool
                  book={book}
                  hasRibbon={count('ribbon') > 0}
                  loggedIn={Boolean(session?.user)}
                  onLogin={onLogin}
                  onShop={()=>setNeeded(['ribbon'])}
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
                  initialId={memorialId}
                  onPaper={openFurnace}
                  loggedIn={Boolean(session?.user)}
                  onLogin={onLogin}
                  onShop={()=>setNeeded(['memorial'])}
                  onUse={useGoods}
                  onSave={write}
                />
              </ScenePanel>
            ) : null}
            {panel === 'read' && hall.id === 'library' ? (
              <ScenePanel title="心经" onClose={() => setPanel(null)}>
                <Library />
              </ScenePanel>
            ) : null}
            {panel === 'inquiry' && hall.back ? (
              <ScenePanel title={`背面 · ${hall.back.name}`} onClose={() => setPanel(null)}>
                <Inquiry back={hall.back} />
              </ScenePanel>
            ) : null}
            <p className="scene-caption"><strong className="scene-focus">{hall.focus}</strong>{doorNote || yardCaption}</p>
          </figure>
          </ScenePan>
        ) : null}
        {scene ? (
          <SceneDock
            actions={[
              ...(!showInside && hall.incense ? [{ label: '上香', onClick: openIncense }] : []),
              ...(hall.id === 'tower' ? [{ label: '合十祈福', onClick: () => setYardRite('pray') }] : []),
              ...((showInside && hall.incense) || hall.id==='pool' ? [{label:hall.id==='pool'?'点莲花灯':'供养',onClick:()=>{setFocus('menu');setPanel('altar')}}] : []),
              ...(showInside
                ? prayerHall ? [] : [{label:exitLabel,onClick:leaveHall}]
                : [alternate]),
              ...(!showInside && hall.paper ? [{ label: '焚化纸钱', onClick: () => openFurnace() }] : []),
              ...(hall.id === 'dizang' && showInside ? [{ label: '往生牌', onClick: () => setPanel('memorial') }] : []),
              ...(showInside && hall.back ? [{label: '问讯', onClick: inquire}] : []),
              { label: '参礼导览', onClick: () => setGuideOpen(true) },
              ...(!showInside ? [{label:backName(hall.id),onClick:()=>walkBack(hall.id)}] : []),
              { label: '快速到达', onClick: openMap },
            ]}
          />
        ) : null}
      </article>
    </section>
  );
}
