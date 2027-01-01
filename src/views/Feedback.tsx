import {useTranslate} from '../language';
import { ask } from '../components/Decision';
import { useEffect, useState } from 'react';
import { request, useAuth } from '../auth';
import { FEEDBACK_REWARD } from '../../server/economy.mjs';
import './feedback.css';

const labels = {pending:'待审核',accepted:'已采纳',declined:'未采纳'};
type Status = keyof typeof labels;
type Entry = {
  id:string; text:string; status:Status; at:string; reviewedAt?:string;
  username?:string; operator?:string; reward?:number;
};
const time = (value:string)=>new Date(value).toLocaleString('zh-CN',{hour12:false});
const message = (err:unknown)=>err instanceof Error ? err.message : '请求失败，请重试';
function RecordCard({row}:{row:Entry}){
  return <>
    <header>
      <span>{row.username && <b>{row.username} · </b>}{time(row.at)}</span>
      <strong>{labels[row.status]}{row.reward ? ' · +'+row.reward+' 金币' : ''}</strong>
    </header>
    <p>{row.text}</p>
    {row.reviewedAt && <small>{row.operator && row.operator+' · '}{time(row.reviewedAt)} 处理</small>}
  </>;
}

export function FeedbackBox({userId}:{userId:string}){
  const tr = useTranslate();
  const {refresh}=useAuth();
  const [rows,setRows]=useState<Entry[]>([]);
  const [text,setText]=useState('');
  const [busy,setBusy]=useState(false);
  const [note,setNote]=useState('');
  async function load(submit=false){
    if(busy)return;
    setBusy(true);
    setNote('');
    try{
      const items=await request<Entry[]>('/api/feedback',submit?{userId,text}:undefined);
      setRows(items);
      if(submit){
        setText('');
        setNote('感谢建言，意见已送达。');
      }
      if(items.some(row=>row.reward)) void refresh();
    }catch(err){setNote(message(err))}
    finally{setBusy(false)}
  }
  return <details className="feedback-box" onToggle={e=>{if(e.currentTarget.open)void load()}}>
    <summary><strong>{tr('意见箱')}</strong> · {tr('每条意见获采纳后奖励')} {FEEDBACK_REWARD} {tr('金币')}</summary>
    <form onSubmit={e=>{e.preventDefault();void load(true)}}>
      <label>您的意见
        <textarea value={text} maxLength={500} rows={4} required disabled={busy}
          placeholder="哪里使用不便？您希望怎样改进？请勿填写密码等隐私信息。"
          onChange={e=>setText(e.target.value)}/>
      </label>
      <footer><small>{text.length} / 500</small>
        <button className="primary" disabled={busy||!text.trim()}>{tr('提交意见')}</button>
      </footer>
    </form>
    <div role="status">{busy?'正在处理…':note}</div>
    <footer><strong>我的意见</strong>
      <button className="ghost" disabled={busy} onClick={()=>void load()}>{tr('刷新记录')}</button>
    </footer>
    {!busy&&!rows.length&&!note&&<p>暂无提交记录</p>}
    {rows.map(row=><article key={row.id}><RecordCard row={row}/></article>)}
  </details>;
}

export function FeedbackReview({version}:{version:number}){
  const [rows,setRows]=useState<Entry[]>([]);
  const [filter,setFilter]=useState<Status>('pending');
  const [busy,setBusy]=useState(false);
  const [note,setNote]=useState('');
  useEffect(()=>{
    let active=true;
    setBusy(true);
    setNote('');
    request<Entry[]>('/api/admin/feedback').then(list=>{if(active)setRows(list)})
      .catch(err=>{if(active)setNote(message(err))})
      .finally(()=>{if(active)setBusy(false)});
    return ()=>{active=false};
  },[version]);
  async function review(row:Entry,status:'accepted'|'declined'){
    const accept=status==='accepted';
    if(busy||!await ask({
      title:accept?'采纳这条意见？':'不采纳这条意见？',
      message:'审核结果提交后无法更改。',
      detail:accept?'向 '+row.username+' 发放 '+FEEDBACK_REWARD+' 金币':undefined,
      action:accept?'采纳并发放':'确认不采纳',style:accept?undefined:'danger',
    }))return;
    setBusy(true);
    setNote('');
    try{
      const result=await request<Entry>('/api/admin/feedback',{id:row.id,status});
      setRows(list=>list.map(item=>item.id===row.id?{...item,...result}:item));
      setNote(accept?'已采纳，'+result.reward+' 金币已入账。':'已标记为未采纳。');
    }catch(err){setNote(message(err))}
    finally{setBusy(false)}
  }
  const visible=rows.filter(row=>row.status===filter);
  return <section className="feedback-box">
    <h2>意见箱</h2>
    <p>显示全部日期的意见。采纳后自动发放 {FEEDBACK_REWARD} 金币，审核结果不可更改。</p>
    <nav className="admin-tabs" aria-label="意见状态">
      {(Object.keys(labels) as Status[]).map(key=>
        <button key={key} className={filter===key?'on':''} onClick={()=>{setFilter(key);setNote('')}}>
          {labels[key]} · {rows.filter(row=>row.status===key).length}
        </button>)}
    </nav>
    <div role="status">{busy?'正在处理…':note}</div>
    {!busy&&!visible.length&&!note&&<p>暂无{labels[filter]}意见</p>}
    {visible.map(row=><article key={row.id}>
      <RecordCard row={row}/>
      {row.status==='pending'&&<footer>
        <button className="ghost" disabled={busy} onClick={()=>review(row,'declined')}>不采纳</button>
        <button className="primary" disabled={busy} onClick={()=>review(row,'accepted')}>采纳并奖励 {FEEDBACK_REWARD} 金币</button>
      </footer>}
    </article>)}
  </section>;
}
