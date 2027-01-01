import {useTranslate} from '../language';
import { ask } from '../components/Decision';
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import type { Deity } from './records';
import { request, useAuth } from '../auth';
import type { TowerPlan } from './towerTypes';
import { nicheAtlas } from './images';
import './tower.css';

const floors = ['一', '二', '三', '四', '五', '六', '七'];
const columns = 48;
const perFloor = columns * floors.length;
const angle = 360 / columns;
const statues = { guanyin: '观音菩萨', maitreya: '弥勒佛' };
const wrap = (n: number) => ((n % columns) + columns) % columns;
const number = (n: number) => String(n + 1).padStart(2, '0');
const address = (slot: number) =>
  `${floors[Math.floor(slot / perFloor)]}层 · 第${floors[Math.floor(slot % perFloor / columns)]}排 · ${number(slot % columns)}号`;

type Purpose = {kind:'memorial'|'living';label:string;relations:string[];prayers:Record<string,string>};
type Place = {slot:number;deity:Deity};
type Offering = Place & {id:string; kind:Purpose["kind"]|null; personId:string; hope:string; until:string|null; withdrawn:boolean};
type Tower = {
  purposes:Purpose[];
  balance:number;
  plans:TowerPlan[];
  tickets:{id:string;months:number}[];
  people:{id:string;number:number;relation:string}[];
  mine:Offering[];
  others:Place[];
};
const locationOf = (item:Place) => item.slot;
const expiry = (until:string|null) => until ? '供奉至 '+new Date(until).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai'}) : '永久供奉';

const blessings = [
  '愿身心安泰，六时吉祥。',
  '愿福慧增长，寿命绵长。',
  '愿病苦消除，身心康宁。',
  '愿阖家和合，眷属安乐。',
  '愿慈心常在，善缘日增。',
];
type Votive = { deity: Deity; prayer: string };

// Keep the same arrangement across visits within this page. Each sector gets
// a light before another round, so the entrance never faces a bare wall.
const arrangements = floors.map(() => {
  const sectors = 8;
  const width = columns / sectors;
  const order: number[] = [];
  for (let i = 0; i < sectors; i++) {
    const cells = Array.from({length: perFloor/sectors}, (_, k) =>
      Math.floor(k/width)*columns + wrap(i*width + k%width - width/2));
    for (let round = 0; cells.length; round++) {
      order[round*sectors+i] = cells.splice(Math.floor(Math.random()*cells.length), 1)[0];
    }
  }
  const lights = Array.from({length: 10 + Math.floor(Math.random()*51)}, (): Votive => ({
    deity: Math.random() < .5 ? 'guanyin' : 'maitreya',
    prayer: blessings[Math.floor(Math.random()*blessings.length)],
  }));
  return {order, lights};
});

function arrangeVotives(shrines: Place[]) {
  const reserved = new Set(shrines.map(locationOf));
  const result = new Map<number,Votive>();
  arrangements.forEach(({order, lights}, level) => {
    let index = 0;
    for (const local of order) {
      const slot = level*perFloor + local;
      if (reserved.has(slot)) continue;
      result.set(slot, lights[index++]);
      if (index === lights.length) break;
    }
  });
  return result;
}

type Props = {
  userId?: string;
  onClose: () => void;
  onLogin: () => void;
};

export function ShrineTower({userId,onClose,onLogin}: Props) {
  const tr = useTranslate();
  const {refresh:refreshSession}=useAuth();
  const [tower,setTower]=useState<Tower>();
  const [loadError,fail]=useState('');
  const [personId,setPerson]=useState('');
  function personLabel(id:string){
    const p=tower?.people.find(p=>p.id===id);
    return p?p.relation+' · '+String(p.number).padStart(2,'0')+'号':'供奉者';
  }
  const [months,choose]=useState<number>();
  const [revision,reload]=useState(0);
  const [pending,setPending]=useState(false);
  useEffect(()=>{
    if(pending) return;
    let live=true;
    const refresh=()=>request<Tower>('/api/tower').then(data=>{
      if(live){setTower(data);fail('')}
    }).catch(e=>{if(live)fail(e.message)});
    void refresh();
    const timer=setInterval(()=>{if(!document.hidden)void refresh()},60000);
    window.addEventListener('focus',refresh);
    return ()=>{live=false;clearInterval(timer);window.removeEventListener('focus',refresh)};
  },[revision,pending]);
  const term=months??tower?.tickets[0]?.months??1;
  const plan=tower?.plans.find(p=>p.months===term);
  const ticket=tower?.tickets.find(t=>t.months===term);
  const active=useMemo(()=>tower?.mine.filter(s=>!s.withdrawn&&(!s.until||Date.parse(s.until)>Date.now()))??[],[tower]);
  const others=useMemo(()=>new Map(tower?.others.map(s=>[s.slot,s])),[tower]);
  const votives=useMemo(()=>arrangeVotives([...(tower?.mine??[]),...(tower?.others??[])]),[tower]);
  const occupied=useMemo(()=>new Map(active.map(item=>[item.slot,item])),[active]);
  const [floor, setFloor] = useState(0);
  const [turn, setTurn] = useState(0);
  const [zoomRow, setZoomRow] = useState<number | null>(null);
  const [picked, setPicked] = useState<number | 'list' | null>(null);
  const [figure, setFigure] = useState<Deity>('guanyin');
  const [kind,setKind]=useState<Purpose['kind']>('memorial');
  const purpose=tower?.purposes?.find(p=>p.kind===kind);
  const people=tower?.people.filter(p=>purpose?.relations.includes(p.relation))??[];
  const [choice,setHope]=useState('');
  const hope=choice||Object.keys(purpose?.prayers??{})[0];
  const memorial=kind==='memorial';
  const typeLabel=(s:Offering)=>tower?.purposes?.find(p=>p.kind===s.kind)?.label??'既有供奉';
  const [message, setMessage] = useState('');
  const [completed, setCompleted] = useState(false);

  const [confirm, setConfirm] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const drag = useRef<{ start: number; turn: number; moved: boolean; width: number } | null>(null);
  const [dragging, setDragging] = useState(false);
  const other=typeof picked==='number'?others.get(picked):undefined;
  const sample = typeof picked === 'number' ? votives.get(picked) : undefined;
  const selected = typeof picked === 'number' ? occupied.get(picked) : undefined;
  const front = wrap(Math.round(turn));
  const verticalCenter = Math.max(1, Math.min(5, zoomRow ?? 3));
  const count = (level: number) => [...votives.keys(),...others.keys(),...occupied.keys()].filter(slot=>Math.floor(slot/perFloor)===level).length;

  useEffect(() => {
    if (picked !== null) {
      dialog.current?.showModal();
      if (dialog.current) dialog.current.scrollTop=0;
    }
    else dialog.current?.close();
  }, [picked]);

  const open = useCallback((slot: number | 'list' | null) => {
    setPerson('');
    choose(undefined);
    setConfirm(false);
    setCompleted(false);
    setMessage('');
    setPicked(slot);
    if (typeof slot !== 'number') return;
    setFloor(Math.floor(slot / perFloor));
    setTurn(t => Math.round(t) + wrap(slot - Math.round(t) + columns / 2) - columns / 2);
    if (zoomRow !== null || occupied.has(slot)) setZoomRow(Math.floor(slot % perFloor / columns));
    setFigure(occupied.get(slot)?.deity ?? 'guanyin');
    setKind('memorial');
    setHope('');
  }, [occupied, zoomRow]);

  const nearest=useMemo(()=>{
    const center=zoomRow??3;
    const rows=[0,1,2,3,4,5,6].sort((a,b)=>Math.abs(a-center)-Math.abs(b-center));
    for(let offset=0;offset<columns;offset++){
      const col=wrap(front+(offset%2?1:-1)*Math.ceil(offset/2));
      for(const row of rows){
        const slot=floor*perFloor+row*columns+col;
        if(!occupied.has(slot)&&!others.has(slot)&&!votives.has(slot)) return slot;
      }
    }
  },[floor,front,zoomRow,occupied,others,votives]);

  // Fractional turns change only the projection, not the buttons in each bay.
  const bays = useMemo(() => Array.from({length:columns/2-1}, (_,i)=>wrap(front+i-columns/4+1)), [front]);
  const cells = useMemo(() => {
    const result: Record<number, React.ReactNode> = {};
    for (const col of bays) {
      result[col] = floors.map((_, n) => {
        const row = 6 - n;
        const slot = floor * perFloor + row * columns + col;
        const votive = votives.get(slot);
        const item = occupied.get(slot) ?? others.get(slot) ?? votive;
        const deity = item?.deity ?? 'guanyin';
        return (
          <button key={slot} type="button" tabIndex={col === front && (zoomRow === null || row === zoomRow) ? 0 : -1}
            className={`tower-cell ${zoomRow === row ? 'close-row' : ''} ${item ? 'lit '+deity : 'vacant'}`}
            aria-label={tr(address(slot)) + ' ' + (votive ? tr('供奉示例')+' '+tr(statues[deity]) : item ? tr('已供奉')+' '+tr(statues[deity]) : tr('空龛'))}
            title={tr(address(slot)) + ' · ' + tr(votive ? '佛龛供奉示例' : item ? '已供奉' : '选择供奉')}
            onClick={() => open(slot)} />
        );
      });
    }
    return result;
  }, [bays, floor, front, occupied, others, open, votives, zoomRow]);

  async function offer(data: FormData,withdraw=false) {
    if (!userId) return onLogin();
    if (sample || other || pending || completed || typeof picked !== 'number' || !plan || !tower) return;
    const payCoins=!withdraw&&!ticket;
    if (payCoins) {
      if (tower.balance<plan.coins) return setMessage('金币不足');
      if (!await ask({
        title:selected?'确认续供':'确认供奉',
        message:address(picked)+' · '+plan.label,
        detail:'使用 '+plan.coins+' 金币，余 '+(tower.balance-plan.coins)+' 金币',
        action:selected?'扣款续供':'扣款供奉',cancel:'返回修改',
      })) return;
    }
    setPending(true);
    setMessage('');
    try {
      const next=await request<Tower>('/api/tower',{
        action:withdraw?'withdraw':selected?'renew':'offer',userId,
        ...(payCoins?{
          payment:'coins',months:term,coins:plan.coins,expectedUntil:selected?.until,
          requestId:Array.from(crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,'0')).join(''),
        }:{ticketId:ticket?.id}),
        shrineId:selected?.id,slot:picked,deity:figure,
        kind,personId,name:data.get('name'),birth:data.get('birth'),relation:data.get('relation'),hope,prayer:data.get('prayer')
      });
      setTower(next);
      if(withdraw) return open(null);
      setCompleted(true);
      if(payCoins) void refreshSession();
      setMessage((selected?'续供圆满。':'供奉圆满，佛龛已点亮。')+(payCoins?'已使用 '+plan.coins+' 金币，余额 '+next.balance+' 金币。':'已使用供奉牌一张，未扣金币。'));
      if(dialog.current) dialog.current.scrollTop=0;
    } catch(error) {
      setMessage(error instanceof Error?error.message:'供奉未完成，请重试。');
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="tower-interior" aria-label="延寿塔内"
      style={{'--niche-atlas': 'url("'+nicheAtlas()+'")'} as CSSProperties}>
      <header className="tower-head">
        <h1>{tr('延寿塔')}</h1>
        <button onClick={() => open('list')}>{tr('我的供奉 ·')} {active.length}</button>
      </header>
      <nav className="storeys" aria-label={tr('楼层')}>
        {floors.map((label, i) => (
          <button key={label} aria-pressed={floor === i} className={count(i) ? 'has-light' : ''}
            onClick={() => { setFloor(i); setZoomRow(null); setTurn(t => Math.round(t/columns)*columns); }}>
            {tr(label+'层')}
          </button>
        ))}
      </nav>
      <div className={'tower-view' + (dragging ? ' dragging' : '') + (zoomRow !== null ? ' close-view' : '')}
        style={{'--radius': 1 / (2 * Math.tan(Math.PI / columns))} as CSSProperties}
        onPointerDown={e => {
          if (!e.isPrimary || e.button !== 0) return;
          const width = e.currentTarget.querySelector('.tower-bay')!.clientWidth / 2;
          drag.current = { start: e.clientX, turn, moved: false, width };
        }}
        onPointerMove={e => {
          const d = drag.current;
          if (!d || !e.isPrimary || !e.buttons) return;
          const dx = d.start - e.clientX;
          if (!d.moved && Math.abs(dx) < 5) return;
          if (!d.moved) {
            e.currentTarget.setPointerCapture(e.pointerId);
            d.moved = true;
            setDragging(true);
          }
          setTurn(d.turn + dx / d.width);
        }}
        onPointerUp={() => { setDragging(false); setTurn(Math.round); }}
        onPointerCancel={() => { drag.current = null; setDragging(false); setTurn(Math.round); }}
        onClickCapture={e => {
          if (drag.current?.moved && e.detail) e.stopPropagation();
          drag.current = null;
        }}>
        <div className="tower-camera">
          <div className="tower-cylinder">
            {/* Project each bay separately to avoid clipping the inner wall at the camera plane. */}
            {bays.map((col, i) => (
              <div className="tower-bay" key={col} data-peripheral={Math.abs(i - 11) > 7 || undefined} style={{
                transform: `perspective(var(--distance)) translateZ(var(--distance)) rotateY(${(turn-col) * angle + .04}deg) translateZ(calc(-1 * var(--distance))) scale(.5) translate(-50%, -50%)`,
                top: `calc(${verticalCenter - 3} * var(--height) / 2)`,
              }}>
                {cells[col]}
                <span aria-hidden="true">{number(col)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
      <footer className="tower-controls">
        {zoomRow !== null && <div className="tower-levels">
          {floors.map((v,i) => <button key={v} aria-pressed={i===zoomRow} onClick={() => setZoomRow(i)}>{tr(v+'排')}</button>)}
        </div>}
        <div className="tower-row">
          <button className="tower-submit find-niche" disabled={nearest===undefined} onClick={()=>{if(nearest!==undefined)open(nearest)}}>{tr(nearest===undefined?'本层已满':'选空龛')}</button>
          <button aria-label={tr('向左转')} onClick={() => setTurn(t => t-1)}>‹</button>
          <div className="tower-bearing">
            <span>{tr(floors[floor]+'层')} · {tr(zoomRow === null ? '七排环龛' : '第'+floors[zoomRow]+'排')} · {number(front)} {tr('号')}</span>
            <div aria-hidden="true">{Array.from({length: columns}, (_, i) =>
              <i key={i} className={front === i ? 'current' : floors.some((_, r) => {
                const slot = floor*perFloor + r*columns + i;
                return occupied.has(slot) || others.has(slot) || votives.has(slot);
              }) ? 'glowing' : ''} />
            )}</div>
          </div>
          <button aria-label={tr('向右转')} onClick={() => setTurn(t => t+1)}>›</button>
          <button onClick={() => setZoomRow(zoomRow === null ? 3 : null)}>{tr(zoomRow === null ? '近观' : '全景')}</button>
          <button type="button" className="tower-exit" onClick={onClose}>{tr('出塔')}</button>
        </div>
        <p>{tr('本层点亮')} {count(floor)} / {perFloor} · {tr('含')} {[...votives.keys()].filter(slot=>Math.floor(slot/perFloor)===floor).length} {tr('处供奉示例')}</p>
      </footer>
      <dialog ref={dialog} className="shrine-dialog" aria-label={tr('佛龛供奉')} onCancel={e => { e.preventDefault(); if (!pending) open(null); }}>
        <button className="tower-close" aria-label={tr('关闭')} disabled={pending} onClick={() => open(null)}>×</button>
        {loadError ? <p role="alert">{loadError} <button onClick={()=>reload(x=>x+1)}>{tr('重试')}</button></p> : !tower ? <p>正在查阅龛位…</p> : !purpose ? <p>请更新延寿塔服务并刷新页面。</p> : picked === 'list' ? <>
          <h2>{tr('我的供奉')}</h2>
          {!userId ? <button className="tower-submit" onClick={onLogin}>{tr('登录查看供奉')}</button> : <>
            <p>余额 {tower.balance} 金币 · 供奉牌 {tower.tickets.length} {tr('张')}</p>
            {tower.plans.map(p=>{
              const n=tower.tickets.filter(t=>t.months===p.months).length;
              return n?<span className="ticket-count" key={p.months}>{p.label} × {n}</span>:null
            })}
            <button onClick={()=>reload(x=>x+1)}>{tr('刷新')}</button>
            {!active.length && <p>尚无在供龛位，点选空龛即可奉请佛像。</p>}
          </>}
          {active.map(item => (
            <button className="tower-record" key={item.id} onClick={() => open(locationOf(item))}>
              <i className={'tower-icon '+(item.deity ?? 'guanyin')} />
              <span>{tr(typeLabel(item))} · {personLabel(item.personId)}<small>{tr(address(item.slot))}<br/>{expiry(item.until)}</small></span> ›
            </button>
          ))}
          {tower.mine.filter(s=>!active.includes(s)).map(s=><p key={s.id}>{typeLabel(s)} · {personLabel(s.personId)} · {address(s.slot)} · {s.withdrawn?'已撤下':'已到期'}</p>)}
        </> : typeof picked === 'number' && <>
          <h2>{tr(address(picked))}</h2>
          {other ? <div className="enshrined"><i className={'tower-icon '+other.deity}/><h3>{statues[other.deity]}</h3>此龛已有供奉，请另择空龛。</div> : sample ? <div className="enshrined">
            <i className={'tower-icon '+sample.deity} />
            <h3>{statues[sample.deity]}</h3>
            <p>佛龛供奉 · 示例</p>
            <p>{sample.prayer}</p>
          </div> : <form key={picked} onSubmit={e => { e.preventDefault(); void offer(new FormData(e.currentTarget)); }}>
            {selected ? <div className="enshrined">
              <i className={'tower-icon '+(selected.deity ?? 'guanyin')} />
              <h3>{statues[selected.deity ?? 'guanyin']}</h3>
              <p>{typeLabel(selected)} · {personLabel(selected.personId)} · {selected.hope}</p>
              <small>{expiry(selected.until)}</small>
            </div> : <>
              <div className="tower-purpose" role="group" aria-label={tr('供奉类型')}>
                {tower.purposes.map(p=><button type="button" key={p.kind} aria-pressed={kind===p.kind} onClick={()=>{
                  if(kind===p.kind)return;
                  setKind(p.kind);setHope('');setPerson('');setMessage('');
                }}>{tr(p.label)}<small>{tr(p.kind==='memorial'?'追思已故亲人':'为在世亲友祝愿')}</small></button>)}
              </div>
              <div className="deity-choice" role="group" aria-label={tr('选择供奉佛像')}>
                {(Object.keys(statues) as Deity[]).map(key => (
                  <button key={key} type="button" aria-pressed={figure === key} onClick={() => setFigure(key)}>
                    <i className={'tower-icon '+key} />{tr(statues[key])}
                  </button>
                ))}
              </div>
              {userId && <>
                {people.length>0&&<label>{tr(memorial?'已故亲人':'在世亲友')}<select aria-label={tr('供奉者')} value={personId} onChange={e=>setPerson(e.target.value)}>
                  <option value="">{tr(memorial?'新增已故亲人':'新增在世亲友')}</option>
                  {people.map(p=>{
                    const last=tower.mine.slice().reverse().find(s=>s.personId===p.id);
                    return <option key={p.id} value={p.id}>{personLabel(p.id)}{last?' · '+tr('上次')+' '+tr(address(last.slot)):''}</option>
                  })}
                </select></label>}
                {!personId&&<>
                  <div className="tower-fields">
                    <label>{tr('称谓')}<select name="relation" key={kind} defaultValue={purpose.relations[0]}>{purpose.relations.map(x => <option key={x} value={x}>{tr(x)}</option>)}</select></label>
                    <label>{tr(memorial?'逝者姓名':'祈福人姓名')}{tr('（必填）')}<input name="name" autoComplete="off" required pattern=".*\S.*" maxLength={20} /></label>
                  </div>
                  <small>{tr('姓名仅用于登记，塔内以称谓和编号显示。')}</small>
                </>}
                <div className="tower-fields">
                  <label>{tr(memorial?'回向心愿':'祈福心愿')}<select name="hope" value={hope} onChange={e=>setHope(e.target.value)}>{Object.keys(purpose.prayers).map(x=><option key={x} value={x}>{tr(x)}</option>)}</select></label>
                  {!personId&&<label>{tr('出生年月（选填）')}<input type="month" name="birth" placeholder="YYYY-MM" max={new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Shanghai'}).slice(0,7)}/></label>}
                </div>
                <label>{memorial?'回向文':'祈愿词'}<textarea key={hope} name="prayer" rows={2} required maxLength={80} defaultValue={purpose.prayers[hope]}/></label>
              </>}
            </>}
            {message && <p role="status">{message}</p>}
            {completed ?
              <button className="tower-submit" type="button" onClick={() => open(null)}>{tr('返回塔内')}</button>
            : confirm && selected ? <>
              <p>撤下后龛位立即开放，已用金币或供奉牌不退回。确认撤下？</p>
              <button type="button" disabled={pending} onClick={() => setConfirm(false)}>{tr('取消')}</button>
              <button type="button" disabled={pending} onClick={()=>void offer(new FormData(),true)}>{tr('确认撤下')}</button>
            </> : <>
              {(!selected||selected.until) && <>
                <strong>{tr(selected?'续供期限':'供奉期限')}</strong>
                <div className="tower-terms" role="group" aria-label={tr('供奉期限')}>
                  {tower.plans.map(p=>{
                    const n=tower.tickets.filter(t=>t.months===p.months).length;
                    return <button type="button" key={p.months} aria-pressed={term===p.months} onClick={()=>choose(p.months)}>
                      {tr(p.label)}<small>{p.coins} {tr('金币')}</small>{n>0&&<strong>{tr('持有')} {n} {tr('张')}</strong>}
                    </button>
                  })}
                </div>
                {!userId ? <button type="button" className="tower-submit" onClick={onLogin}>{tr('登录后供奉')}</button> :
                  plan && <div className="tower-payment">
                    <div className="tower-help">余额 {tower.balance} {tr('金币')}{ticket?' · 使用赠牌，不扣金币':tower.balance<plan.coins?' · 还差 '+(plan.coins-tower.balance)+' 金币':' · 供奉后余 '+(tower.balance-plan.coins)+' 金币'}</div>
                    <button className="tower-submit" type="submit" disabled={pending||(!ticket&&tower.balance<plan.coins)}>
                      {tr(pending?'正在办理…':!ticket&&tower.balance<plan.coins?'金币不足':(selected?'确认续供':'点亮佛龛')+' · '+(ticket?plan.label+'赠牌':plan.label+' '+plan.coins+' 金币'))}
                    </button>
                  </div>}
              </>}
              {selected && <button type="button" disabled={pending} onClick={() => setConfirm(true)}>{tr('撤下供奉')}</button>}
            </>}
          </form>}
        </>}
      </dialog>
    </section>
  );
}
