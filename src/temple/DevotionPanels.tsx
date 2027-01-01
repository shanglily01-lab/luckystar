import {useTranslate} from '../language';
import { imageUrl, mobileAssets } from './images';
import {useState} from 'react';
import {ARTICLES,DEAD_RELATIONS,WISH_KINDS} from './catalog';
import type {Book} from './records';
const BACK_SCENES: Record<string, string> = {
  weituo: '/temple/weituo.jpg',
  bigan: '/temple/bigan.jpg',
};

export function Library() {
  const sutra = ARTICLES.find(item=>item.title==='心经')!;
  return <div className="temple-about"><p>{sutra.body}</p></div>;
}

export function Inquiry({ back }: { back: { id: string; name: string; mantra: string; seek: string } }) {
  const tr = useTranslate();
  const [bowed, setBowed] = useState(false);
  return (
    <div className="inquiry">
      <img src={imageUrl(BACK_SCENES[back.id] || '',mobileAssets()?640:0)} decoding="async" alt={back.name} />
      <p className="mantra">{back.mantra}</p>
      <p>{back.seek}</p>
      {bowed ? <p className="hint">问讯礼毕。</p> : <button className="rite-act" type="button" onClick={() => setBowed(true)}>{tr('合掌问讯')}</button>}
    </div>
  );
}

export function MemorialDesk({
  book,
  hasTablet,
  initialId,
  onPaper,
  loggedIn,
  onLogin,
  onShop,
  onUse,
  onSave,
}: {
  book: Book;
  hasTablet: boolean;
  initialId: string;
  onPaper: (id: string) => void;
  loggedIn: boolean;
  onLogin: () => void;
  onShop: () => void;
  onUse: (id: string) => Promise<void>;
  onSave: (book: Book) => void;
}) {
  const tr = useTranslate();
  const [form, setForm] = useState({ relation: '母亲', name: '', prayer: '愿仰仗地藏菩萨慈悲愿力，离苦得乐。' });
  const [letter, setLetter] = useState('');
  const [picked, setPicked] = useState(initialId || book.memorials[0]?.id || '');
  const [submitting,setSubmitting]=useState(false);
  const [localError, setLocalError] = useState('');

  return (
    <div>

      <p className="hint">为亡者敬立往生牌，寄托追思。牌位与寄语默认存于本机，可在香客簿中主动备份。</p>
      {localError ? <p className="error">{localError}</p> : null}
      <form className="stack" onSubmit={async (event) => {
        event.preventDefault();
        if (!loggedIn) return onLogin();
        if (!hasTablet) return onShop();
        if (!form.name.trim()) return setLocalError('请填写故人姓名');
        if (book.memorials.length >= 20) return setLocalError('往生牌最多 20 条');
        if(submitting)return;
        setSubmitting(true);
        try {
          await onUse('memorial');
        } catch (reason) {
          setLocalError(reason instanceof Error ? reason.message : '立位未成，请重试');
          return;
        } finally {setSubmitting(false)}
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
        <label className="field"><span>回向愿文</span>
          <textarea rows={2} maxLength={40} value={form.prayer} onChange={(event) => setForm({ ...form, prayer: event.target.value })} />
        </label>
        <button className="primary" type="submit" disabled={submitting}>{tr(hasTablet ? '立往生牌' : '请取往生牌')}</button>
      </form>
      <ul>
        {book.memorials.map((item) => <li key={item.id}><button type="button" className="ghost" aria-pressed={picked===item.id} onClick={() => setPicked(item.id)}>{item.relation} {item.name}</button></li>)}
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
          <button className="primary" type="submit">{tr('敬存寄语')}</button>
          <button className="ghost" type="button" onClick={()=>onPaper(picked)}>{tr('往化宝炉追思 ·')} {book.memorials.find(m=>m.id===picked)?.name}</button>
          {book.rites.filter(rite=>rite.memorialId===picked).map(rite=><p key={rite.id} className="hint">
            焚化追思 · {new Date(rite.at).toLocaleDateString('zh-CN')} · {rite.wish}
          </p>)}
          <ul>
            {book.letters.filter((item) => item.memorialId === picked).map((item) => (
              <li key={item.id}>{item.body} · 寄语已存</li>
            ))}
          </ul>
        </form>
      ) : null}
    </div>
  );
}

export function WishPool({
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
  const tr = useTranslate();
  const [kind, setKind] = useState<string>(WISH_KINDS[0]);
  const [body, setBody] = useState('');
  const [open, setOpen] = useState(false);
  const [submitting,setSubmitting]=useState(false);
  const [localError, setLocalError] = useState('');

  return (
    <div>
      <form className="stack" onSubmit={async (event) => {
        event.preventDefault();
        setLocalError('');
        if (!loggedIn) return onLogin();
        if (!hasRibbon) return onShop();
        if (!body.trim()) return setLocalError('请书写所愿');
        if(submitting)return;
        setSubmitting(true);
        try {
          await onUse('ribbon');
        } catch (reason) {
          setLocalError(reason instanceof Error ? reason.message : '系愿未成，请重试');
          return;
        } finally {setSubmitting(false)}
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
        <label className="field"><span>所愿，限 80 字</span>
          <textarea maxLength={80} value={body} onChange={(event) => setBody(event.target.value)} />
        </label>
        <label className="check"><input type="checkbox" checked={open} onChange={(event) => setOpen(event.target.checked)} /> 标记愿意分享（目前仅自己可见）</label>
        {localError ? <p className="error">{localError}</p> : null}
        <button className="primary" type="submit" disabled={submitting}>{tr(hasRibbon ? '系绸寄愿' : '请取红绸')}</button>
      </form>
      <h2>心愿簿</h2>
      <ul className="ribbons">
        {book.wishes.map((item) => (
          <li key={item.id}>
            <span>{item.kind} · {item.body}{item.done ? ' · 已还愿' : ''}</span>
            {!item.done ? <button className="ghost" type="button" onClick={() => onSave({ ...book, wishes: book.wishes.map((wish) => wish.id === item.id ? { ...wish, done: true } : wish) })}>{tr('还愿')}</button> : null}
          </li>
        ))}
      </ul>
    </div>
  );
}
