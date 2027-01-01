import {useTranslate} from '../language';
import './wash.css';
import { useEffect, useRef, useState } from 'react';
import { HandImage } from './images';
import type { VisitorLook } from './visitor';

const washPoster = '/temple/wash/rinse.webp?v=5';

export function VisitorWash({ onDone, onCancel }: { onDone: () => void; onCancel: () => void }) {
  const tr = useTranslate();
  const dialog = useRef<HTMLDialogElement>(null);
  const [still, setStill] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches);

  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    // Cap the wait even when the browser blocks autoplay or the connection stalls.
    const timer = window.setTimeout(onDone, still ? 1000 : 1250);
    return () => {
      window.clearTimeout(timer);
      element.close();
    };
  }, [onDone, still]);

  return (
    <dialog className="wash-play" ref={dialog} aria-label={tr('净手')} onCancel={onCancel}>
      {still ? <img className="wash-still" src={washPoster} alt="" />
        : <video src="/temple/wash/rinse.mp4?v=5" poster={washPoster} muted playsInline autoPlay
            onEnded={onDone} onError={() => setStill(true)} />}
    </dialog>
  );
}

export function VisitorIncense({ visitor, kind, lit = true }: { visitor: VisitorLook; kind: string; lit?: boolean }) {
  return (
    <div className={lit ? 'visitor-pov incense is-lit' : 'visitor-pov incense'}>
      <HandImage src={visitor.incense} />
      <span>{lit ? `双手恭举三支${kind}，齐眉` : `双手恭持三支${kind}，待燃`}</span>
    </div>
  );
}
