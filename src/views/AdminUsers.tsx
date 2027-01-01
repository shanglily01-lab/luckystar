import { useEffect, useRef, useState } from 'react';
import { request } from '../auth';
import { HALLS } from '../temple/catalog';
import './adminUsers.css';

type Address = { at:string; ip:string; region:string; source?:string };
type Account = {
  id:string; username:string; active:boolean; balance:number; email:string;
  createdAt:string; login?:Address; visit?:Address;
};
const filters = {total:'全部账号',active:'已激活',pending:'待激活',today:'今日登录'};
type Filter = keyof typeof filters;
type Report = {stats:Record<Filter,number>;total:number;page:number;pages:number;rows:Account[]};
const kinds = {page:'打开首页',login:'登录',activate:'激活登录',visit:'到访',enter:'进入',bow:'礼拜'};
type Activity = Address & {kind:keyof typeof kinds; hall?:string; path?:string; signedInAt?:string};
type Detail = Account & {
  timeline:Activity[]; geoEnabled:boolean; invitedBy:string; invited:string[];
  bag:{name:string;count:number}[]; ledger:{id:string;reason:string;at:string;delta:number}[];
};
type Grant = {onGrant:(id:string,target?:"tower")=>void};
const day = new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Shanghai'});
const clock = new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',hourCycle:'h23',hour:'2-digit',minute:'2-digit',second:'2-digit'});
function date(at:string) { return at ? day.format(new Date(at)) : '—'; }
function time(at:string) { return clock.format(new Date(at)); }
function stamp(at?:string) { return at ? date(at)+' '+time(at) : '暂无记录'; }

function useReport<T>(path:string,version:number) {
  const [data,setData]=useState<T>();
  const [error,setError]=useState('');
  useEffect(()=>{
    let active=true;
    setError('');
    const timer=setTimeout(()=>{
      request<T>(path).then(value=>{if(active)setData(value)}).catch(e=>{
        if(active){setError(e.message);setData(undefined)}
      });
    },path.includes('q=')?180:0);
    return ()=>{active=false;clearTimeout(timer)};
  },[path,version]);
  return {data,error};
}

export function AdminUsers({version,onGrant}:Grant & {version:number}) {
  const [q,search]=useState('');
  const [page,go]=useState(1);
  const [status,filter]=useState<Filter>('total');
  const [sort,order]=useState('login');
  const [id,select]=useState('');
  const params=new URLSearchParams({q:q.trim(),page:String(page),status,sort});
  const {data,error}=useReport<Report>('/api/admin/users?'+params,version);
  return <section className="user-list">
    <div className="user-stats">{(Object.keys(filters) as Filter[]).map(key=>
      <button key={key} type="button" aria-pressed={status===key} onClick={()=>{filter(key);go(1)}}>
        {filters[key]}<strong>{data?.stats[key]??'—'}</strong>
      </button>)}</div>
    <div className="user-search">
      <input aria-label="查找用户" type="search" placeholder="用户名、邮箱、ID、IP 或地区" maxLength={120} value={q}
        onChange={e=>{search(e.target.value);go(1)}}/>
      <select aria-label="用户排序" value={sort} onChange={e=>{order(e.target.value);go(1)}}>
        <option value="login">最近登录优先</option><option value="created">最新注册优先</option><option value="balance">金币从高到低</option>
      </select>
    </div>
    {error ? <p className="error">{error}</p> : !data ? <p>正在读取用户…</p> : <>
      <div className="user-head"><span>账号 / 注册日期</span><span>最近登录 · 北京时间</span><span>登录 IP / 地区</span><span>金币</span><span>操作</span></div>
      {data.rows.map(u=><article className="user-line" key={u.id}>
        <div><b>{u.username}</b> {!u.active&&<em>待激活</em>}<small>{date(u.createdAt)} 注册</small></div>
        <div><span>{u.login?date(u.login.at):'暂无登录记录'}</span><small>{u.login?time(u.login.at):u.visit?'有到访记录':''}</small></div>
        <div><span>{u.login?.ip||'—'}</span><small>{u.login?.region || (u.visit ? '到访 IP · '+u.visit.ip : '')}</small></div>
        <strong>{u.balance.toLocaleString()}<small>金币</small></strong>
        <button type="button" onClick={()=>select(u.id)}>查看详情</button>
      </article>)}
      {!data.rows.length && <p className="hint">没有匹配的账号，可更换关键词或筛选条件。</p>}
      <div className="user-pages"><span>共 {data.total} 人 · {data.page} / {data.pages} 页</span>
        <button disabled={data.page===1} onClick={()=>go(data.page-1)}>上一页</button>
        <button disabled={data.page===data.pages} onClick={()=>go(data.page+1)}>下一页</button>
      </div>
      <p className="hint">登录与到访明细保留近 90 天。历史到访 IP 不计作登录 IP。游客记录在「到访」中查看。</p>
    </>}
    {id && <UserDetail key={id} id={id} onGrant={onGrant} close={()=>select('')}/>}
  </section>;
}

const tabs=['到访轨迹','登录记录','资产与邀请'] as const;
export function UserDetail({id,onGrant,close}:Grant & {id:string;close:()=>void}) {
  const dialog=useRef<HTMLDialogElement>(null);
  const [tab,choose]=useState<typeof tabs[number]>(tabs[0]);
  const [when,setWhen]=useState('');
  const [limit,more]=useState(30);
  const [version,refresh]=useState(0);
  const {data:u,error}=useReport<Detail>('/api/admin/users?id='+encodeURIComponent(id),version);
  useEffect(()=>{
    const el=dialog.current!;
    el.showModal();
    return ()=>el.close();
  },[]);
  const rows=u?.timeline.filter(r=>(!when||date(r.at)===when) &&
    (tab===tabs[0]||r.kind==='login'||r.kind==='activate'))??[];
  return <dialog className="user-detail" ref={dialog} aria-label="用户详情" onCancel={close}>
    <header><strong>{u?.username||'用户详情'}</strong>
      <button onClick={()=>refresh(n=>n+1)}>刷新</button><button aria-label="关闭详情" onClick={close}>关闭</button>
    </header>
    <div className="user-body">
      {error?<p className="error">{error}</p>:!u?<p>正在读取…</p>:<>
        <div className="user-meta">{u.active?'已激活':'待激活'} · {u.email||'未绑定邮箱'} · {date(u.createdAt)} 注册<br/>ID　{u.id}</div>
        <div className="user-summary">
          <div>最近登录 IP<b>{u.login?.ip||'—'}</b>{u.login?.region}<small>{stamp(u.login?.at)}</small></div>
          <div>金币余额<b>{u.balance.toLocaleString()}</b>
            {u.active&&<><button onClick={()=>onGrant(id,"tower")}>赠供奉牌</button><button className="primary" onClick={()=>onGrant(id)}>发放金币</button></>}</div>
        </div>
        <nav className="user-nav">{tabs.map(t=><button key={t} aria-pressed={t===tab}
          onClick={()=>{choose(t);more(30)}}>{t}</button>)}</nav>
        {tab!==tabs[2]?<>
          <div className="user-date"><input aria-label="筛选日期" type="date" value={when} onChange={e=>{setWhen(e.target.value);more(30)}}/>
            {when&&<button onClick={()=>setWhen('')}>全部日期</button>}<span>{rows.length} 条</span></div>
          {!u.geoEnabled&&<p className="hint">未配置公网 IP 属地查询。</p>}
          {!rows.length&&<p className="hint">该时段暂无记录。</p>}
          <ol className="user-timeline">{rows.slice(0,limit).map((r,i)=>
            <li key={i} className={r.kind==='login'||r.kind==='activate'?'signed':''}>
              <time>{date(r.at)}<br/>{time(r.at)}</time>
              <div><b>{kinds[r.kind]} {r.hall ? HALLS.find(h=>h.id===r.hall)?.name||r.hall : r.path==='/'?'':r.path}
                {r.signedInAt?'（到访后登录）':''}</b>
                <span>{r.ip} · {r.region||'未知区域'}</span>
                <small>IP 来源　{r.source==='socket'?'直连地址':r.source||'历史未记录'}</small></div>
            </li>)}</ol>
          {rows.length>limit&&<button onClick={()=>more(n=>n+30)}>加载更早记录</button>}
        </>:<>
          <h2>邀请关系</h2><p>邀请人　{u.invitedBy||'无'}<br/>已邀请 {u.invited.length} 人　{u.invited.join('、')}</p>
          <h2>背包</h2><p>{u.bag.map(g=>g.name+' × '+g.count).join('、')||'暂无物品'}</p>
          <h2>金币流水 · 最近 50 笔</h2>
          {!u.ledger.length&&<p>暂无流水</p>}
          {u.ledger.map(r=><div className="user-entry" key={r.id}><div>{r.reason}<small>{stamp(r.at)}</small></div>
            <strong>{r.delta>0?'+':''}{r.delta}</strong></div>)}
        </>}
      </>}
    </div>
  </dialog>;
}
