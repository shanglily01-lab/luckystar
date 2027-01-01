import {useTranslate} from '../language';
import { useEffect, useRef, useState } from 'react';
import { ARTICLES, PATH, entryLabel, hallOf, type HallId } from './catalog';
import './guide.css';

export function HallGuide({ initial, onClose }: { initial: HallId; onClose: () => void }) {
  const tr = useTranslate();
  const [id, select] = useState(initial);
  const hall = hallOf(id);
  const dialog = useRef<HTMLDialogElement>(null);
  const folk = hall.kicker === '民间';
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return <dialog ref={dialog} className="hall-guide" aria-label={tr('参礼导览')} onCancel={onClose}
    onClick={e=>{if(e.target===dialog.current) onClose()}}>
    <header>
      <span>参礼导览</span>
      <select aria-label="选择殿堂" value={id} onChange={e => select(e.target.value as HallId)}>
        {PATH.map(key=><option key={key} value={key}>{tr(hallOf(key).name)}</option>)}
      </select>
      <button aria-label="收起导览" onClick={onClose}>×</button>
    </header>
    <article key={id}>
      <div className="guide-title">{folk ? '民间信俗' : hall.incense ? '佛门殿堂' : '寺院巡礼'}</div>
      <h2>{hall.mantra || hall.name}</h2>
      <section className="guide-focus">
        <strong>{hall.focus}</strong>
        <p>{hall.seek}</p>
      </section>
      <p>{hall.note}</p>
      <h3>{hall.incense ? folk ? '神像与典故' : '尊像与表法' : '所见与寓意'}</h3>
      <p>{hall.imageMeaning}</p>
      <h3>发愿文</h3>
      <blockquote>{hall.prayer}</blockquote>
      <h3>{folk ? '礼敬之仪' : '参礼之仪'}</h3>
      <p>{hall.etiquette}</p>
      {hall.incense && <p className="guide-route">由侧门{entryLabel(hall.id)}，择左右拜垫行三礼。院中拈香随愿。</p>}
      {hall.paper && <p className="guide-route">院外化宝炉供民俗寄愿，焚化纸钱全凭自愿。</p>}
      <h3>佛门常识</h3>
      {ARTICLES.map(item=><details key={item.title}><summary>{item.title}</summary><p>{item.body}</p></details>)}
    </article>
  </dialog>;
}
