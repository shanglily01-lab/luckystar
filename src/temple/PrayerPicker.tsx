import {useTranslate} from '../language';
import { useRef, useState } from 'react';
import { hallOf, type HallId } from './catalog';
import { prayers } from './prayers';
import './prayerPicker.css';

export function PrayerPicker({ id, value, onPick, disabled }: {
  id: HallId;
  value: string;
  onPick: (text: string) => void;
  disabled?: boolean;
}) {
  const tr = useTranslate();
  const dialog = useRef<HTMLDialogElement>(null);
  const [category, setCategory] = useState(0);
  const groups = prayers[id];
  if (!groups) return null;
  const [name, ...verses] = groups[category];

  function open() {
    const current = groups?.findIndex(([, ...items]) => items.some(([, text]) => text === value));
    setCategory(Math.max(0, current ?? 0));
    dialog.current?.showModal();
  }

  return <>
    <button type="button" className="choose-prayer" onClick={open} disabled={disabled} aria-haspopup="dialog">
      {tr('选祈愿文 · 15 则')}
    </button>
    <dialog ref={dialog} className="prayer-picker" aria-label={tr('选祈愿文')}
      onCancel={event => event.stopPropagation()}
      onClick={event => { if (event.target === dialog.current) dialog.current.close(); }}>
      <header>
        <strong>{tr(hallOf(id).name)} · {tr('祈愿文')}</strong>
        <button type="button" aria-label={tr('关闭祈愿文')} onClick={() => dialog.current?.close()}>×</button>
      </header>
      <div className="prayer-groups">
        {groups.map(([label], index) => <button key={label} type="button"
          aria-pressed={index === category} onClick={() => setCategory(index)}>{tr(label)}</button>)}
      </div>
      <div className="prayer-list" key={name}>
        {verses.map(([title, text]) => <button key={title} type="button" aria-pressed={value === text}
          onClick={() => { onPick(text); dialog.current?.close(); }}>
          <strong>{title}<span>{tr(value === text ? '已选' : '选用')}</span></strong>
          {text}
        </button>)}
      </div>
    </dialog>
  </>;
}
