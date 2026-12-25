import { useEffect, useState, type ReactNode } from 'react';
import { goodsPlaces, useAuth } from '../auth';
import { hallOf, type HallId } from './catalog';
import { GoodsIcon } from './Inventory';

const key = (user:string) => 'luckystar.altar.'+user;
export function clearAltar(user:string) { sessionStorage.removeItem(key(user)); }

export function Altar({hall,now,focus,onShop,onLogin,panel}:{
  panel:(content:ReactNode)=>ReactNode;
  hall:HallId; now:number; focus:string; onShop:(id:string)=>void; onLogin:()=>void;
}) {
  const {session,consumeTemple}=useAuth();
  const user=session?.user?.id ?? '';
  const [visit,setVisit]=useState<Record<string,string[]>>(()=>JSON.parse(sessionStorage.getItem(key(user)) || '{}'));
  const [pending,setPending]=useState(false);
  const [note,setNote]=useState('');
  const goods=(session?.bag ?? []).filter(g=>g.kind==='offer' && goodsPlaces(g).includes(hall));
  const light=session?.lights?.find(item=>item.hall===hall && Date.parse(item.until!)>now);
  const shown=goods.filter(g=>g.id==='oil' ? light : visit[hall]?.includes(g.id));
  const [selected,setSelected]=useState(focus);
  useEffect(()=>{setSelected(focus);setNote('')},[focus]);
  async function offer(id:string) {
    if(!user) return onLogin();
    if(pending) return;
    setPending(true);
    try {
      await consumeTemple(id,hall);
      if(id!=='oil') {
        const next={...visit,[hall]:[...(visit[hall] ?? []),id]};
        setVisit(next);
        sessionStorage.setItem(key(user),JSON.stringify(next));
      }
      setNote('已敬献'+goods.find(g=>g.id===id)?.name+'，背包扣除 1 件。');
      setSelected('');
    } catch(err) {setNote(err instanceof Error ? err.message : '供养未完成');}
    finally {setPending(false);}
  }
  return <>
    {shown.length>0 && <div className={'offering-shelf'+(hall==='pool'?' floating-lotus':'')} aria-label="已供奉">
      {shown.map(g=><span key={g.id} title={g.name}><GoodsIcon id={g.id}/></span>)}
    </div>}
    {focus && panel(<div className="altar-menu">
      <p>{hallOf(hall).name} · 确认后从背包扣 1 件</p>
      {light && <p>供灯至 {new Date(light.until!).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai'})}（北京时间）</p>}
      {note && <p role="status">{note}</p>}
      {goods.map(g=>{
        const placed=g.id!=='oil' && visit[hall]?.includes(g.id);
        return <div className="goods-row" key={g.id}>
          <GoodsIcon id={g.id}/><div>{g.name} × {g.count}<small>{g.usage}</small></div>
          <button className="supply-choice" data-next={selected===g.id || undefined} disabled={pending || placed} onClick={()=>{
            if(!user) return onLogin();
            if(!g.count) return onShop(g.id);
            if(selected!==g.id) return setSelected(g.id);
            void offer(g.id);
          }}>{placed?'已敬献':!g.count?'请取':selected===g.id?'确认供养':g.id==='oil'&&light?'添油':'选用'}</button>
        </div>
      })}
    </div>)}
  </>
}
