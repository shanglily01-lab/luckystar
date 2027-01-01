import {useTranslate} from '../language';
import { useLayoutEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './decision.css';

type Options = {
  title: string;
  message: string;
  action: string;
  cancel?: string;
  detail?: string;
  style?: 'leave' | 'danger';
};
type Field = {label:string; initial:string; integer?:boolean};

let active=false;

// Separate from the page tree so this also works during lazy-load failures
// and above an already open offering dialog.
function show(options:Options,field?:Field):Promise<string|null> {
  if(active) return Promise.resolve(null);
  active=true;
  const host=document.createElement('div');
  document.body.append(host);
  const root=createRoot(host);
  return new Promise(resolve=>{
    function finish(value:string|null) {
      root.unmount();
      host.remove();
      active=false;
      resolve(value);
    }
    root.render(<Decision options={options} field={field} finish={finish}/>);
  });
}

export async function ask(options:Options) {
  return (await show(options))!==null;
}
export function editValue(options:Options,field:Field) {
  return show(options,field);
}

function Decision({options:o,field,finish}:{
  options:Options;field?:Field;finish:(value:string|null)=>void;
}) {
  const tr = useTranslate();
  const dialog=useRef<HTMLDialogElement>(null);
  const input=useRef<HTMLInputElement>(null);
  const [error,setError]=useState('');
  useLayoutEffect(()=>{
    const el=dialog.current!;
    el.showModal();
    if(input.current){input.current.focus();input.current.select()}
    return ()=>el.close();
  },[]);
  function submit(){
    const value=input.current?.value.trim()??'';
    if(field?.integer&&(!/^[0-9]+$/.test(value)||Number(value)<1||Number(value)>10000)){
      setError('请输入 1 至 10000 的整数');
      input.current?.focus();
      return;
    }
    finish(value);
  }
  return <dialog ref={dialog} className="decision" data-style={o.style} aria-labelledby="decision-title"
    aria-describedby="decision-body" onCancel={e=>{e.preventDefault();finish(null)}}
    onClick={e=>{if(e.target===e.currentTarget)finish(null)}}>
    <form noValidate onSubmit={e=>{e.preventDefault();submit()}}>
      {o.style==='leave'&&<div className="decision-gate" aria-hidden="true"><span>棲雲寺</span></div>}
      <div className="decision-content">
        <div className="decision-mark" aria-hidden="true">
          <svg viewBox="0 0 42 26" width="36" height="23" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round">
            <path d="M21 23Q8 15 21 2Q34 15 21 23ZM21 23Q9 23 6 7Q12 8 16 12M21 23Q33 23 36 7Q30 8 26 12M21 23Q9 27 1 15L9 16M21 23Q33 27 41 15L33 16"/>
          </svg>
        </div>
        <h2 id="decision-title">{tr(o.title)}</h2>
        <div id="decision-body"><p>{tr(o.message)}</p>{o.detail&&<strong>{o.detail}</strong>}</div>
        {field&&<label>{field.label}
          <input ref={input} inputMode={field.integer?'numeric':'text'} defaultValue={field.initial}
            maxLength={100} autoComplete="off" aria-invalid={!!error} aria-describedby={error?'decision-error':undefined}
            onInput={()=>setError('')}/>
          {error&&<span role="alert" id="decision-error">{error}</span>}
        </label>}
        <div className="decision-actions">
          <button type="button" onClick={()=>finish(null)}>{tr(o.cancel??'取消')}</button>
          <button type="submit">{tr(o.action)}</button>
        </div>
      </div>
    </form>
  </dialog>;
}
