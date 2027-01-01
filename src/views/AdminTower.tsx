import {useEffect,useState} from 'react';
import {request} from '../auth';
import type {TowerPlan} from '../temple/towerTypes';
import './adminTower.css';

const actions={grant:'赠牌',price:'调价',offer:'供奉',renew:'续供',withdraw:'撤下'};
type Order={id:string;userId?:string;action:keyof typeof actions;operator?:string;at:string;months?:number;coins?:number;slot?:number;ticketId?:string};
type Report={
  plans:TowerPlan[];
  users:{id:string;username:string}[];
  orders:Order[];
  tickets:{id:string;userId:string;months:number}[];
  shrines:{id:string;userId:string;slot:number;kind:string|null;deity:string;until:string|null;withdrawn:boolean}[];
};
const endpoint='/api/admin/tower';
function address(n:number){
  return (1+Math.floor(n/336))+'层 · '+(1+Math.floor(n%336/48))+'排 · '+(1+n%48)+'号';
}

export function AdminTower({initialId,version}:{initialId:string;version:number}){
  const [data,setData]=useState<Report>();
  const [userId,pick]=useState(initialId);
  const [months,choose]=useState(12);
  const [notice,note]=useState('');
  const [busy,setBusy]=useState(false);
  const [search,find]=useState('');
  const [limit,more]=useState(30);
  const [history,toggle]=useState(false);
  const [draft,setDraft]=useState<{userId:string;months:number;requestId:string}>();
  useEffect(()=>{
    let live=true;
    request<Report>(endpoint).then(r=>{if(live)setData(r)}).catch(e=>{if(live)note(e.message)});
    return ()=>{live=false};
  },[version]);
  async function save(body:object,message:string){
    setBusy(true);
    note('');
    try{
      setData(await request<Report>(endpoint,body));
      setDraft(undefined);
      note(message);
    }catch(e){note(e instanceof Error?e.message:'未能保存，请重试')}
    finally{setBusy(false)}
  }
  if(!data)return <p>{notice||'正在读取供奉记录…'}</p>;
  const names=new Map(data.users.map(u=>[u.id,u.username]));
  const labels=new Map(data.plans.map(p=>[p.months,p.label]));
  const user=names.get(userId);
  const matches=(id?:string)=>!search.trim()||names.get(id??'')?.toLowerCase().includes(search.trim().toLowerCase());
  const orders=data.orders.filter(o=>matches(o.userId)||o.id.includes(search.trim()));
  const shrines=data.shrines.filter(s=>matches(s.userId));
  const unused=new Set(data.tickets.map(t=>t.id));
  return <section className="tower-admin">
    <div className="ta-panes">
      <section>
        <h2>赠送供奉牌</h2>
        <p>每次赠送一张，使用时起算期限。赠牌不扣金币，不产生收入。</p>
        <label>香客账号<select disabled={busy||!!draft} value={userId} onChange={e=>{pick(e.target.value);note('')}}>
          <option value="">选择已激活账号</option>
          {data.users.map(u=><option key={u.id} value={u.id}>{u.username}</option>)}
        </select></label>
        <label>供奉期限<select disabled={busy||!!draft} value={months} onChange={e=>choose(Number(e.target.value))}>
          {data.plans.map(p=><option key={p.months} value={p.months}>{p.label} · 持有 {data.tickets.filter(t=>t.userId===userId&&t.months===p.months).length} 张</option>)}
        </select></label>
        {draft?<div><p>确认赠予「{user}」{labels.get(months)}供奉牌一张？</p>
          <button disabled={busy} onClick={()=>setDraft(undefined)}>取消</button>{' '}
          <button className="primary" disabled={busy} onClick={()=>save({action:'grant',...draft},'已赠予 '+user+' '+labels.get(months)+'供奉牌一张')}>确认赠送</button></div>:
          <button className="primary" disabled={busy||!user} onClick={()=>{
            note('');
            const requestId=Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('');
            setDraft({userId,months,requestId});
          }}>赠送供奉牌</button>}
      </section>
      <section>
        <h2>供奉定价（金币）</h2><p>供奉和续供使用相同的金币定价，赠牌可抵用对应期限。</p>
        {data.plans.map(p=><form key={p.months+'-'+p.coins} onSubmit={e=>{
          e.preventDefault();
          const coins=Number(new FormData(e.currentTarget).get('coins'));
          if(coins!==p.coins)void save({action:'price',months:p.months,coins},p.label+'供奉已调整为 '+coins+' 金币');
        }}>
          <label>{p.label}<input aria-label={p.label+'金币数'} type="number" min="1" max="99999999" step="1" name="coins" required defaultValue={p.coins}/></label>
          <button disabled={busy||!!draft}>保存</button>
        </form>)}
      </section>
    </div>
    {notice&&<p role="status">{notice}</p>}
    <div className="ta-filter">
      <button aria-pressed={!history} onClick={()=>{toggle(false);more(30)}}>供奉记录 · {shrines.length}</button>
      <button aria-pressed={history} onClick={()=>{toggle(true);more(30)}}>订单与操作 · {orders.length}</button>
      <input placeholder="搜索账号或订单号" aria-label="搜索账号或订单号" value={search} onChange={e=>{find(e.target.value);more(30)}}/>
    </div>
    {history?orders.slice(0,limit).map(o=><article key={o.id}>
      <b>{actions[o.action]} · {names.get(o.userId??'')??o.operator}</b>
      <span>{labels.get(o.months??-1)} {o.slot!==undefined&&address(o.slot)} {o.action==='grant'?(unused.has(o.ticketId!)?'待使用':'已使用'):o.coins?o.coins+' 金币':o.ticketId?'使用赠牌':o.action==='price'?'旧版参考价':''}</span>
      <small>{new Date(o.at).toLocaleString('zh-CN')} · {o.id}</small>
    </article>):shrines.slice(0,limit).map(s=><article key={s.id}>
      <b>{names.get(s.userId)} · {s.kind==='memorial'?'往生荐亡':s.kind==='living'?'在世祈福':'既有供奉'} · {s.deity==='guanyin'?'观音菩萨':'弥勒佛'}</b>
      <span>{address(s.slot)}</span>
      <small>{s.withdrawn?'已撤下':!s.until?'永久供奉':(Date.parse(s.until)<=Date.now()?'已到期 · ':'供奉至 ')+new Date(s.until).toLocaleString('zh-CN')}</small>
    </article>)}
    {!(history?orders:shrines).length&&<p>暂无匹配记录</p>}
    {(history?orders:shrines).length>limit&&<button onClick={()=>more(limit+30)}>查看更多</button>}
  </section>
}
