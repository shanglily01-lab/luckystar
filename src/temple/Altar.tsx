import {useTranslate, useItemHelp} from '../language';
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { goodsPlaces, useAuth } from '../auth';
import { hallOf, type HallId } from './catalog';
import { GoodsIcon } from './Inventory';

const key = (user:string) => 'luckystar.altar.'+user;
export function clearAltar(user:string) { sessionStorage.removeItem(key(user)); }

export function Altar({hall,now,focus,onShop,onLogin,onDone,panel}:{
  onDone:()=>void;
  panel:(content:ReactNode)=>ReactNode;
  hall:HallId; now:number; focus:string; onShop:(id:string)=>void; onLogin:()=>void;
}) {
  const tr = useTranslate();
  const help = useItemHelp();
  const {session,consumeTemple}=useAuth();
  const user=session?.user?.id ?? '';
  const [visit,setVisit]=useState<Record<string,string[]>>(()=>{try{return JSON.parse(sessionStorage.getItem(key(user))||'{}')||{}}catch{return {}}});
  const [pending,setPending]=useState('');
  const [placedItem,setPlacedItem]=useState(false);
  const done=useRef(onDone);
  useLayoutEffect(()=>{done.current=onDone},[onDone]);
  const dialog=useRef<HTMLDialogElement>(null);
  useLayoutEffect(()=>{
    if(!pending)return;
    const el=dialog.current!;
    el.showModal();
    return ()=>el.close();
  },[pending]);
  useEffect(()=>{
    if(!placedItem)return;
    const timer=window.setTimeout(()=>{
      setPending('');
      setPlacedItem(false);
      done.current();
    },850);
    return ()=>clearTimeout(timer);
  },[placedItem]);
  const [note,setNote]=useState('');
  const goods=(session?.bag ?? []).filter(g=>g.kind==='offer' && goodsPlaces(g).includes(hall));
  const light=session?.lights?.find(item=>item.hall===hall && Date.parse(item.until!)>now);
  const shown=goods.filter(g=>g.id==='oil' ? light : visit[hall]?.includes(g.id));
  useEffect(()=>{setNote('')},[focus]);
  async function offer(id:string) {
    if(!user) return onLogin();
    if(pending) return;
    setPending(id);
    setNote('');
    try {
      await Promise.all([
        consumeTemple(id,hall),
        new Promise(resolve=>window.setTimeout(resolve,1900))
      ]);
      if(id!=='oil') {
        const next={...visit,[hall]:[...(visit[hall] ?? []),id]};
        setVisit(next);
        try {sessionStorage.setItem(key(user),JSON.stringify(next));} catch { /* Keep the current visit in memory. */ }
      }
      setPlacedItem(true);
    } catch(err) {
      setPending('');
      setNote(err instanceof Error ? err.message : '供养未完成');
    }
  }
  return <>
    {shown.length>0 && <div className={'offering-shelf'+(hall==='pool'?' floating-lotus':'')} aria-label={tr('已供奉')}>
      {shown.map(g=><span key={g.id} data-offer={g.id} title={g.name}><GoodsIcon id={g.id}/></span>)}
    </div>}
    {pending && <dialog className="offering-rite" ref={dialog} aria-label="敬献供养" onCancel={e=>e.preventDefault()}>
      <GoodsIcon id={pending}/>
      <strong role="status">{placedItem?'礼毕 · 已敬献':'虔心敬献'}{goods.find(g=>g.id===pending)?.name}</strong>
    </dialog>}
    {focus && !pending && panel(<div className="altar-menu">
      <p>{hallOf(hall).name} · 点击已有供品即敬献一件，礼毕自动返回</p>
      {light && <p>供灯至 {new Date(light.until!).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai'})}（北京时间）</p>}
      {note && <p role="status">{note}</p>}
      {goods.map(g=>{
        const placed=g.id!=='oil' && visit[hall]?.includes(g.id);
        return <button type="button" className="goods-row" key={g.id} disabled={placed} onClick={()=>{
          if(!user) return onLogin();
          if(!g.count) return onShop(g.id);
          void offer(g.id);
        }}>
          <GoodsIcon id={g.id}/><span>{tr(g.name)} × {g.count}<small>{help(g)}</small></span>
          <span className="supply-choice" data-next={(!placed && g.count>0 && focus===g.id) || undefined}>
            {tr(placed?'已敬献':!g.count?'请取':g.id==='oil'&&light?'添油':'敬献')}
          </span>
        </button>
      })}
    </div>)}
  </>
}
