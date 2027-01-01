import {useTranslate, useItemHelp} from '../language';
import { useEffect, useRef, useState } from 'react';
import { goodsPlaces, useAuth, useDailyCheckin, type Goods } from '../auth';
import { imageUrl } from './images';
import { hallOf, type HallId } from './catalog';
import { loadBook } from './records';
import './inventory.css';

export type Trip = { hall: HallId; item: string };
const tabs = { bag: '背包', shop: '价目表', figures: '我的佛龛', history: '使用记录' };
const types = { all: '全部', light: '香烛灯供', offering: '花果清水', wish: '祈愿追思', figure: '小佛像' };
function categoryOf(item: Goods) {
  if (item.kind === 'figure') return 'figure';
  if (['incense','sandal','candle','oil','lotus'].includes(item.id)) return 'light';
  return item.kind === 'offer' ? 'offering' : 'wish';
}
const art: Record<string, number> = { candle:0, oil:1, flower:2, fruit:3, water:4, lotus:5, incense:6, sandal:6, paper:7, ribbon:8 };
const portraits:Record<string,string> = {sakyamuni:'mahavira', maitreya:'maitreya',guanyin:'guanyin',wenshu:'wenshu',yaoshi:'yaoshi',dizang:'dizang'};
const glyphs: Record<string,string> = { memorial:'愿', shrine:'塔' };
export function GoodsIcon({id}: {id:string}) {
  const pos = art[id];
  if (id.startsWith('figure-')) return <i aria-hidden="true" className="goods-portrait" style={{backgroundImage:'url('+imageUrl('/temple/'+portraits[id.slice(7)]+'.jpg',216)+')'}}/>;
  return pos === undefined
    ? <i aria-hidden="true" className="goods-seal">{glyphs[id]}</i>
    : <i aria-hidden="true" className={pos>=3 && pos<6 ? "goods-art middle-row" : "goods-art"} style={{backgroundPosition: (pos%3)*50+'% '+Math.floor(pos/3)*50+'%'}}/>;
}

export function Inventory({ initial = 'bag', onTravel, onCheckin, onLogin, quick }: {
  initial?: keyof typeof tabs;
  quick?: { ids: string[]; onBought: (id:string)=>void };
  onTravel: (trip:Trip)=>void;
  onCheckin: ()=>void;
  onLogin: ()=>void;
}) {
  const tr = useTranslate();
  const help = useItemHelp();
  const { session, offline, exchangeTemple, consumeTemple } = useAuth();
  const [tab,setTab] = useState(initial);
  const [category,setCategory] = useState<keyof typeof types>('all');
  const [chosen,choose] = useState('');
  const [quantity,setQuantity]=useState(1);
  const confirmation = useRef<HTMLDialogElement>(null);
  const activeCard = useRef<HTMLDivElement>(null);
  useEffect(() => {
    setQuantity(1);
    if (!chosen) return;
    if (tab === 'shop') confirmation.current?.showModal();
    else activeCard.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [chosen, tab]);
  const [trading,setBusy] = useState(false);
  const [note,setNote] = useState('');
  const daily=useDailyCheckin(setNote);
  const busy=trading||daily.pending;
  if (!session) return <p>{offline ? '暂时无法获取价目表，请检查连接后重试。' : '正在读取道具…'}</p>;
  if (!session.user && tab !== 'shop') return <button className="primary" onClick={onLogin}>{tr('登录后兑换')}</button>;
  const {bag,balance,figures = [],itemUses = []} = session;
  const old = session.user ? loadBook(session.user.id).figures : [];
  const enshrined = (item:Goods) => figures.includes(item.id) || old.includes(item.name);
  const owned = bag.filter(g=>g.count > 0);
  const groups = tab === 'shop'
    ? Object.keys(types).filter(key => key !== 'all' && (category === 'all' || key === category))
        .map(key => ({ title: types[key as keyof typeof types], items: bag.filter(g => g.kind !== 'premium' && g.coins !== null && categoryOf(g) === key && (!quick || quick.ids.includes(g.id))) })).filter(group=>group.items.length)
    : [{ title: '', items: owned }];
  const purchase = tab === 'shop' ? bag.find(g => g.id === chosen) : undefined;
  const total=(purchase?.coins??0)*quantity;
  const places = purchase ? goodsPlaces(purchase) : [];
  const collection = bag.filter(g=>g.kind==='figure' && enshrined(g));
  async function transact(item:Goods, buy:boolean) {
    if (busy) return;
    setBusy(true);
    setNote('');
    try {
      if (buy) await exchangeTemple(item.id,quantity);
      else await consumeTemple(item.id,'personal');
      setNote(item.name + (buy ? ' × '+quantity+' 已放入背包' : '已请入个人佛龛'));
      choose('');
      if (buy) quick?.onBought(item.id);
      else setTab('figures');
    } catch (err) {
      choose('');
      setNote(err instanceof TypeError ? '连接中断，请刷新核对余额和背包，避免重复兑换。' :
        err instanceof Error ? err.message : '操作未完成，请重试');
    } finally {setBusy(false);}
  }
  function switchTab(next:keyof typeof tabs) {
    setTab(next);
    choose('');
    setNote('');
  }
  return <div className="inventory">
    {session.user ? <><div className="purse"><strong>{balance} {tr('金币')}</strong>
      <button disabled={busy||daily.disabled} onClick={daily.sign}>{tr(daily.label)}</button>
      {session.checkedInToday && <button disabled={busy} onClick={onCheckin}>{tr('邀友得金币')}</button>}
    </div>
    {!quick && <div className="inventory-tabs">
      {(Object.keys(tabs) as (keyof typeof tabs)[]).map(key=><button key={key} disabled={busy} aria-pressed={tab===key} onClick={()=>switchTab(key)}>{tr(tabs[key])}</button>)}
    </div>}
    </> : <div className="purse"><span>{tr('可直接浏览全部道具')}</span><button onClick={onLogin}>{tr('登录兑换')}</button></div>}
    {!quick && tab==='shop' && <div className="goods-filter" role="group" aria-label={tr('道具分类')}>{(Object.keys(types) as (keyof typeof types)[]).map(key =>
      <button key={key} disabled={busy} aria-pressed={category===key} onClick={()=>{setCategory(key);choose('');setNote('')}}>{tr(types[key])}</button>
    )}</div>}
    {note && <p className="goods-notice" role="status">{note}</p>}
    {purchase && <dialog className="goods-confirm" ref={confirmation} aria-label={tr('确认兑换')}
      onCancel={event=>{event.stopPropagation(); if (busy) event.preventDefault(); else choose('');}}>
      <h3>{tr(purchase.name)} · {purchase.coins} {tr('金币')}</h3>
      <p>{help(purchase)}</p>
      {session.user&&purchase.kind!=='figure'&&<div className="goods-choices">
        <button disabled={busy||quantity===1} aria-label={tr('减少数量')} onClick={()=>setQuantity(n=>n-1)}>−</button>
        <strong>{quantity} {tr('件 · 共')} {total} {tr('金币')}</strong>
        <button disabled={busy||quantity>=99} aria-label={tr('增加数量')} onClick={()=>setQuantity(n=>n+1)}>＋</button>
      </div>}
      {note&&<p role="alert">{note}</p>}
      {purchase.kind!=='figure' && places.length>0 &&
        <p>{tr('可用地点')} · {places.map(h=>tr(h==='personal'?'我的佛龛':hallOf(h)?.name||'')).filter(Boolean).join('、')}</p>}
      <div className="goods-choices">
        <button disabled={busy} onClick={()=>choose('')}>{tr('取消')}</button>
        {!session.user ? <button onClick={onLogin}>{tr('登录后兑换')}</button> :
          total>balance ? <button disabled={busy} onClick={session.checkedInToday?onCheckin:daily.sign}>
            {tr('还差')} {total-balance} {tr('金币 ·')} {tr(session.checkedInToday?'邀友得金币':daily.label)}
          </button> :
          <button disabled={busy} onClick={()=>void transact(purchase,true)}>
            {tr(busy?'正在兑换…':'兑换 '+quantity+' 件 · 余 '+(balance-total)+' 金币')}
          </button>}
      </div>
    </dialog>}
    <div className="inventory-list" key={tab+category}>
    {tab==='history' ? <>
      <p>最近 40 次使用 · 兑换扣款见香客簿的金币记录</p>
      {!itemUses.length && <p>暂无使用记录。</p>}
      {itemUses.map(use => <div key={use.id} className="goods-row">
        <GoodsIcon id={use.goodsId}/><div>{bag.find(g=>g.id===use.goodsId)?.name}
        <small>{use.hall==='personal' ? '我的佛龛' : hallOf(use.hall as HallId)?.name} · {new Date(use.at).toLocaleString('zh-CN')}</small></div><b>−1</b>
      </div>)}
    </> : tab==='figures' ? <>
      <p>从背包请入小佛像，每种可供奉一尊。</p>
      <div className="figure-cabinet">{collection.map(item=><div key={item.id}><GoodsIcon id={item.id}/>{tr(item.name)}</div>)}</div>
      {!collection.length && <button onClick={()=>{switchTab('shop');setCategory('figure')}}>{tr('往客堂恭请佛像')}</button>}
    </> : <>
      <p>{tr(quick ? '轻触价格确认兑换，收入背包后回到当前场景。' : tab==='shop' ? '轻触价格，确认兑换后收入背包。' : '选取所需物品，前往相应殿堂。')}</p>
      {tab==='bag' && !owned.length && <button onClick={()=>switchTab('shop')}>{tr('暂无物品，往客堂请取 ›')}</button>}
      {tab==='bag'&&session.lights.map(l=><p key={l.id}>供灯 · {hallOf(l.hall as HallId)?.name} · {new Date(l.until!).toLocaleDateString('zh-CN')} 到期</p>)}
      {groups.map(({title,items})=><section key={title} className="goods-group">
      {title && <h3>{tr(title)}<small>{items.length} {tr('款')}</small></h3>}
      {items.map(item=>{
        const premium=item.kind==='premium';
        const unique=item.kind==='figure';
        const price=item.coins ?? 0;
        const blocked=unique && (item.count>0 || enshrined(item));
        const expanded=chosen===item.id;
        return <div key={item.id} ref={expanded ? activeCard : null} className="goods-card">
          <div className="goods-row">
            <GoodsIcon id={item.id}/>
            <div><strong>{tr(item.name)}</strong> {item.count>0 && <em>× {item.count}</em>}<small>{help(item)}</small></div>
            {premium ? <small>暂存</small> : tab==='shop' ?
              <button disabled={busy || blocked} aria-expanded={expanded} onClick={()=>{choose(expanded?'':item.id);setNote('')}}>
                {price} {tr('金币')}{blocked && <small>{tr(enshrined(item) ? '已供奉' : '已拥有')}</small>}
              </button> :
              <button disabled={busy || unique && enshrined(item)} aria-expanded={expanded} onClick={()=>{choose(expanded?'':item.id);setNote('')}}>
                {tr(expanded ? '收起' : unique ? enshrined(item) ? '已供奉' : '请入' : '前往')}
              </button>}
          </div>
          {expanded && tab==='bag' && <div className="goods-choices">
            {item.count>0 && !premium && (unique ?
              <button disabled={busy || enshrined(item)} onClick={()=>void transact(item,false)}>{tr('请入我的佛龛')}</button> :
              goodsPlaces(item).map(hall=>hall!=='personal' && <button disabled={busy} key={hall} onClick={()=>onTravel({item:item.id,hall})}>{tr('去')} {tr(hallOf(hall).name)}</button>))}
          </div>}
        </div>
      })}
      </section>)}
    </>}
    </div>
  </div>
}

export function QuickShop({ids,onClose,onLogin,onCheckin,onTravel}: {
  ids:string[];
  onClose:(bought?:string)=>void;
  onLogin:()=>void;
  onCheckin:()=>void;
  onTravel:(trip:Trip)=>void;
}) {
  const tr = useTranslate();
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(()=>{
    const el = dialog.current!;
    el.showModal();
    return ()=>el.close();
  },[]);
  return <dialog ref={dialog} className="quick-shop" aria-label={tr('请取供品')} onCancel={()=>onClose()}>
    <header><h2>{tr('请取供品')}</h2>
      <button type="button" onClick={()=>onClose()} aria-label={tr('关闭购买')}>×</button>
    </header>
    <Inventory initial="shop" quick={{ids,onBought:onClose}} onTravel={onTravel} onLogin={onLogin} onCheckin={onCheckin} />
  </dialog>;
}
