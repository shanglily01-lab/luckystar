import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { HOPES, RELATIONS } from './catalog';
import { activeShrines, addYear, type Book, type Deity, type Shrine } from './records';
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

// Old records held 12 places per storey. Keep their original storey and number in its lowest row.
function locationOf(item: Shrine) {
  return item.deity ? item.slot : Math.floor(item.slot / 12) * perFloor + item.slot % 12;
}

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

function arrangeVotives(shrines: Shrine[]) {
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
  book: Book;
  now: number;
  loggedIn: boolean;
  hasTicket: boolean;
  onClose: () => void;
  onLogin: () => void;
  onUse: (id: string) => Promise<void>;
  onSave: (book: Book) => void;
};

export function ShrineTower(props: Props) {
  const { book, now, loggedIn, hasTicket, onClose, onLogin, onSave, onUse } = props;
  const votives = useMemo(()=>arrangeVotives(book.shrines), [book.shrines]);
  const active = useMemo(() => activeShrines(book, now), [book, now]);
  const occupied = useMemo(() => new Map(active.map(item => [locationOf(item), item])), [active]);
  const initial = active.length ? locationOf(active[active.length - 1]) : 0;
  const [floor, setFloor] = useState(Math.floor(initial / perFloor));
  const [turn, setTurn] = useState(initial % columns);
  const [zoomRow, setZoomRow] = useState<number | null>(null);
  const [picked, setPicked] = useState<number | 'list' | null>(null);
  const [figure, setFigure] = useState<Deity>('guanyin');
  const [hope, setHope] = useState('平安');
  const [message, setMessage] = useState('');
  const [completed, setCompleted] = useState(false);
  const [pending, setPending] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const drag = useRef<{ start: number; turn: number; moved: boolean; width: number } | null>(null);
  const [dragging, setDragging] = useState(false);
  const sample = typeof picked === 'number' ? votives.get(picked) : undefined;
  const selected = typeof picked === 'number' ? occupied.get(picked) : undefined;
  const front = wrap(Math.round(turn));
  const verticalCenter = Math.max(1, Math.min(5, zoomRow ?? 3));
  const count = (level: number) => arrangements[level].lights.length + active.filter(s => Math.floor(locationOf(s) / perFloor) === level).length;

  useEffect(() => {
    if (picked !== null) dialog.current?.showModal();
    else dialog.current?.close();
  }, [picked]);

  const open = useCallback((slot: number | 'list' | null) => {
    setConfirm(false);
    setCompleted(false);
    setMessage('');
    setPicked(slot);
    if (typeof slot !== 'number') return;
    setFloor(Math.floor(slot / perFloor));
    setTurn(t => Math.round(t) + wrap(slot - Math.round(t) + columns / 2) - columns / 2);
    if (zoomRow !== null) setZoomRow(Math.floor(slot % perFloor / columns));
    setFigure(occupied.get(slot)?.deity ?? 'guanyin');
    setHope('平安');
  }, [occupied, zoomRow]);

  // Fractional turns change only the projection, not the buttons in each bay.
  const bays = useMemo(() => Array.from({length:columns/2-1}, (_,i)=>wrap(front+i-columns/4+1)), [front]);
  const cells = useMemo(() => {
    const result: Record<number, React.ReactNode> = {};
    for (const col of bays) {
      result[col] = floors.map((_, n) => {
        const row = 6 - n;
        const slot = floor * perFloor + row * columns + col;
        const votive = votives.get(slot);
        const item = occupied.get(slot) ?? votive;
        const deity = item?.deity ?? 'guanyin';
        return (
          <button key={slot} type="button" tabIndex={col === front && (zoomRow === null || row === zoomRow) ? 0 : -1}
            className={`tower-cell ${zoomRow === row ? 'close-row' : ''} ${item ? 'lit '+deity : 'vacant'}`}
            aria-label={address(slot) + (votive ? ' 生祠示例 '+statues[deity] : item ? ' 已供奉'+statues[deity] : ' 空龛')}
            title={address(slot) + (votive ? ' · 生祠供奉示例' : item ? ' · 已供奉' : ' · 预览')}
            onClick={() => open(slot)} />
        );
      });
    }
    return result;
  }, [bays, floor, front, occupied, open, votives, zoomRow]);

  async function offer(data: FormData) {
    if (sample || pending || completed || typeof picked !== 'number') return;
    if (!loggedIn) return onLogin();
    if (!hasTicket) return;
    const name = String(data.get('name') ?? '').trim();
    if (!selected && !name) return setMessage('请填写供奉人的姓名。');
    if (!selected && active.length >= 20) return setMessage('同时供奉的生祠牌最多为 20 位。');
    if (selected && Date.parse(selected.until) <= Date.now()) return setMessage('供奉已到期，请重新选位。');
    setPending(true);
    setMessage('');
    try {
      await onUse('shrine');
      const from = new Date().toISOString();
      const shrines = selected
        ? book.shrines.map(s => s.id === selected.id ? { ...s, until: addYear(s.until) } : s)
        : [...book.shrines, {
            id: String(Date.now()), slot: picked, deity: figure, name, hope, from, until: addYear(from),
            relation: String(data.get('relation')), illness: String(data.get('illness') ?? ''),
            prayer: String(data.get('prayer') ?? ''), withdrawn: false,
          }];
      onSave({ ...book, shrines });
      setCompleted(true);
      setMessage(selected ? '已续供一年。' : '供奉完成，佛龛已点亮。');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '供奉未完成，请重试。');
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="tower-interior" aria-label="延寿塔内"
      style={{'--niche-atlas': 'url("'+nicheAtlas()+'")'} as CSSProperties}>
      <header className="tower-head">
        <button type="button" className="tower-exit" onClick={onClose}>
          <svg aria-hidden="true" width="19" height="19" viewBox="0 0 20 20" fill="none"
            stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M8 4 2 10l6 6M2 10h16" />
          </svg>
          出塔
        </button>
        <h1>延寿塔</h1>
        <button onClick={() => open('list')}>我的供奉 · {active.length}</button>
      </header>
      <nav className="storeys" aria-label="楼层">
        {floors.map((label, i) => (
          <button key={label} aria-pressed={floor === i} className={count(i) ? 'has-light' : ''}
            onClick={() => { setFloor(i); setZoomRow(null); setTurn(t => Math.round(t/columns)*columns); }}>
            {label}层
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
        <div className="tower-row">
          <button aria-label="向左转" onClick={() => setTurn(t => t-1)}>‹</button>
          <div className="tower-bearing">
            <span>{floors[floor]}层 · {zoomRow === null ? '七排环龛' : '第'+floors[zoomRow]+'排'} · {number(front)} 号</span>
            <div aria-hidden="true">{Array.from({length: columns}, (_, i) =>
              <i key={i} className={front === i ? 'current' : floors.some((_, r) => {
                const slot = floor*perFloor + r*columns + i;
                return occupied.has(slot) || votives.has(slot);
              }) ? 'glowing' : ''} />
            )}</div>
          </div>
          <button aria-label="向右转" onClick={() => setTurn(t => t+1)}>›</button>
          <button onClick={() => setZoomRow(zoomRow === null ? 3 : null)}>{zoomRow === null ? '近观' : '全景'}</button>
        </div>
        {zoomRow !== null && <div className="tower-levels">
          {floors.map((v,i) => <button key={v} aria-pressed={i===zoomRow} onClick={() => setZoomRow(i)}>{v}排</button>)}
        </div>}
        <p>本层点亮 {count(floor)} / {perFloor} · 含 {arrangements[floor].lights.length} 处生祠示例</p>
      </footer>
      <dialog ref={dialog} className="shrine-dialog" aria-label="佛龛供奉" onCancel={e => { e.preventDefault(); if (!pending) open(null); }}>
        <button className="tower-close" aria-label="关闭" disabled={pending} onClick={() => open(null)}>×</button>
        {picked === 'list' ? <>
          <h2>我的供奉</h2>
          {!active.length && <p>暂无供奉。点选空龛，可预览观音菩萨或弥勒佛。</p>}
          {active.map(item => (
            <button className="tower-record" key={item.id} onClick={() => open(locationOf(item))}>
              <i className={'tower-icon '+(item.deity ?? 'guanyin')} />
              <span>{item.relation} · {item.name}<small>{address(locationOf(item))}</small></span> ›
            </button>
          ))}
        </> : typeof picked === 'number' && <>
          <h2>{address(picked)}</h2>
          {sample ? <div className="enshrined">
            <i className={'tower-icon '+sample.deity} />
            <h3>{statues[sample.deity]}</h3>
            <p>生祠供奉 · 示例</p>
            <p>{sample.prayer}</p>
          </div> : <form key={picked} onSubmit={e => { e.preventDefault(); void offer(new FormData(e.currentTarget)); }}>
            {selected ? <div className="enshrined">
              <i className={'tower-icon '+(selected.deity ?? 'guanyin')} />
              <h3>{statues[selected.deity ?? 'guanyin']}</h3>
              <p>{selected.relation} · {selected.name} · {selected.hope}</p>
              <p>{selected.prayer}</p>
              <small>供奉至 {new Date(selected.until).toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai' })}</small>
            </div> : <>
              <div className="deity-choice" role="group" aria-label="选择供奉佛像">
                {(Object.keys(statues) as Deity[]).map(key => (
                  <button key={key} type="button" aria-pressed={figure === key} onClick={() => setFigure(key)}>
                    <i className={'tower-icon '+key} />{statues[key]}
                  </button>
                ))}
              </div>
              {loggedIn && hasTicket && <>
                <div className="tower-fields">
                  <label>称谓<select name="relation" defaultValue="母亲">{RELATIONS.map(x => <option key={x}>{x}</option>)}</select></label>
                  <label>姓名<input name="name" required maxLength={20} /></label>
                  <label>所求<select name="hope" value={hope} onChange={e => setHope(e.target.value)}>{HOPES.map(x => <option key={x}>{x}</option>)}</select></label>
                </div>
                {hope === '病愈' && <label>病况（选填）<input name="illness" maxLength={40} /></label>}
                <label>祈福语<input name="prayer" maxLength={40} defaultValue="祈求平安健康" /></label>
              </>}
            </>}
            {message && <p role="status">{message}</p>}
            {completed ?
              <button className="tower-submit" type="button" onClick={() => open(null)}>返回塔内</button>
            : confirm && selected ? <>
              <p>确认撤下这尊供奉？佛龛将恢复为空位。</p>
              <button type="button" onClick={() => setConfirm(false)}>取消</button>
              <button type="button" onClick={() => {
                onSave({ ...book, shrines: book.shrines.map(item => item.id === selected?.id ? {...item, withdrawn: true} : item) });
                open(null);
              }}>确认撤下</button>
            </> : <>
              {hasTicket ? <button className="tower-submit" type="submit" disabled={pending}>
                {pending ? '正在供奉…' : !loggedIn ? '登录后供奉' : (selected ? '续供一年' : '点亮一年')+' · 生祠牌 × 1'}
              </button> : <p>延寿塔供奉与续供为充值专享，暂未开放。</p>}
              {selected && <button type="button" disabled={pending} onClick={() => setConfirm(true)}>撤下供奉</button>}
            </>}
          </form>}
        </>}
      </dialog>
    </section>
  );
}
