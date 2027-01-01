import {useTranslate} from '../language';
import { ask } from '../components/Decision';
import {Volume} from '../temple/HallSound';
import {useState} from 'react';
import {request,type Session} from '../auth';
import {loadProfile,saveProfile} from '../lib/storage';
import {loadBook,saveBook,type Book} from '../temple/records';
import {HALLS} from '../temple/catalog';
import type {Profile} from '../types';
import './journal.css';

type Archive={userId?:string;revision:number;at?:string;data:{profile:Profile;book:Book}|null};
const day=(iso:string)=>new Date(iso).toLocaleDateString('zh-CN');
const hall=(id:string)=>HALLS.find(h=>h.id===id)?.name||id;
const sayings=['心怀慈悲，言语柔和。','于一呼一吸间，照见当下。','一念善心，始于举手之劳。','静听一声钟，放下片刻忧。','愿今日所行，皆能利益他人。'];
const festivals:Record<string,string>={'2-19':'观音菩萨圣诞','4-8':'浴佛节','6-19':'观音菩萨成道日','7-15':'盂兰盆节','9-19':'观音菩萨出家日','12-8':'腊八节'};
function dates(){
  const lunar=new Intl.DateTimeFormat('zh-CN-u-ca-chinese',{month:'numeric',day:'numeric',timeZone:'Asia/Shanghai'});
  return Array.from({length:32},(_,i)=>{
    const date=new Date(Date.now()+86400000*i);
    const parts=Object.fromEntries(lunar.formatToParts(date).map(p=>[p.type,p.value]));
    const label=festivals[parts.month+'-'+parts.day]||({1:'初一',15:'十五'} as Record<string,string>)[parts.day];
    return i&&!label?'':day(date.toISOString())+' · '+new Intl.DateTimeFormat('zh-CN-u-ca-chinese',{month:'long',day:'numeric',timeZone:'Asia/Shanghai'}).format(date)+' '+(label||'');
  }).filter(Boolean);
}
export default function Journal({account,profile}:{account:Session;profile:Profile|null}){
  const tr = useTranslate();
  const uid=account.user!.id;
  const pk='luckystar.profile.v1.'+uid;
  const [book,setBook]=useState(()=>loadBook(uid));
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  const [ledger,setLedger]=useState(account.ledger);
  const legacy=loadProfile();
  const [calendar]=useState(dates);
  async function run(task:()=>Promise<void>){
    setBusy(true);setMessage('');
    try{await task()}catch(e){setMessage(e instanceof Error?e.message:'操作未完成')}finally{setBusy(false)}
  }
  function restore(data:NonNullable<Archive['data']>){
    if(typeof data.profile?.name!=='string'||!['rites','shrines','memorials','wishes','letters','figures'].every(k=>Array.isArray(data.book?.[k as keyof Book]))) throw Error('存档格式异常');
    saveBook(data.book,uid);
    saveProfile(data.profile,pk);
  }
  async function cloud(action:'save'|'load'|'delete'){
    const previous=await request<Archive>('/api/archive');
    if(previous.userId&&previous.userId!==uid)throw Error('账号已切换，请刷新');
    if(action!=='save'&&!previous.data) throw Error('尚无云端存档');
    const stamp=previous.data?'已有存档于 '+new Date(previous.at!).toLocaleString()+'。':'';
    const options={
      save:{title:'备份到云端',message:'将姓名、生辰、祈愿、追思和礼佛记录上传至本账号。'+(previous.data?'这将覆盖原有云端存档。':''),action:'确认备份'},
      load:{title:'恢复云端存档',message:'将用云端存档覆盖当前账号在本机的资料和礼佛簿。',action:'覆盖并恢复'},
      delete:{title:'删除云端存档？',message:'删除后无法恢复，本机资料将保留。',action:'确认删除'},
    };
    if(!await ask({...options[action],detail:stamp,style:action==='delete'?'danger':undefined}))return;
    if(action==='load'){restore(previous.data!);location.reload();return}
    await request('/api/archive',{userId:uid,revision:previous.revision,data:action==='delete'?null:{profile,book}});
    setMessage(action==='delete'?'云端存档已删除':'已备份至本账号');
  }
  function exportFile(){
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([JSON.stringify({profile,book},null,2)],{type:'application/json'}));
    a.download='礼佛簿.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);
  }
  return <div className="journal">
    <details><summary>{tr('声音与画质')}</summary><Volume/><p><label>{tr('场景画质')} <select defaultValue={localStorage.getItem("quality")||"auto"} onChange={e=>{localStorage.setItem("quality",e.target.value);document.documentElement.dataset.quality=e.target.value}}><option value="auto">{tr('自动')}</option><option value="high">{tr('精细')}</option><option value="medium">{tr('均衡')}</option><option value="low">{tr('省电')}</option></select></label></p></details>
    {profile&&<>
      <details><summary>{tr('礼佛日历 · 每日一偈')}</summary>
        <blockquote>{sayings[Math.floor((Date.now()+28800000)/86400000)%sayings.length]}</blockquote>
        {calendar.map(d=><p key={d}>{d}</p>)}
      </details>
      <details><summary>{tr('我的礼佛簿 ·')} {book.rites.length} {tr('次')}</summary>
        <h3>祈愿与还愿</h3>
        {!book.wishes.length&&<p>尚无所愿，可前往许愿池系红绸。</p>}
        {book.wishes.map(w=><p key={w.id}>{day(w.at)} · {w.body} {w.done?'已还愿':<button onClick={async()=>{
          if(!await ask({title:'此愿已圆满？',message:'确认后，礼佛簿会将这条心愿标记为已还愿。',action:'确认还愿'}))return;
          const next={...book,wishes:book.wishes.map(x=>x.id===w.id?{...x,done:true}:x)};
          saveBook(next,uid);setBook(next);
        }}>{tr('还愿')}</button>}</p>)}
        <h3>供灯与佛龛</h3>
        {account.lights.map(l=><p key={l.id}>{hall(l.hall)} · {day(l.until!)} 到期 · 余 {Math.max(0,Math.ceil((Date.parse(l.until!)-Date.now())/86400000))} 天</p>)}
        {account.figures.map(id=><p key={id}>{account.bag.find(g=>g.id===id)?.name}</p>)}
        <h3>追思</h3>
        {book.memorials.map(m=><p key={m.id}>{m.relation} {m.name} · {m.prayer}</p>)}
        {book.letters.map(l=><p key={l.id}>{day(l.at)} · {l.body}</p>)}
        <h3>参礼与供养</h3>
        {book.rites.map(r=><p key={r.id}>{day(r.at)} · {hall(r.hall)} · {r.incense} {r.wish}</p>)}
        {account.itemUses.map(u=><p key={u.id}>{day(u.at)} · {hall(u.hall)} · {account.bag.find(g=>g.id===u.goodsId)?.name}</p>)}
      </details>
      <details><summary>{tr('金币流水 · 余额')} {account.balance}</summary>
        <button disabled={busy} onClick={()=>run(async()=>setLedger(await request('/api/ledger')))}>{tr('查看全部流水')}</button>
        {ledger.map((e,i)=><p key={i}>{day(e.at)} · {e.reason}　{e.delta>0?'+':''}{e.delta}</p>)}
      </details>
    </>}
    <details open={!profile&&!!legacy}><summary>{tr('资料管理 · 备份与恢复')}</summary>
      <p>仅保存在本机，主动备份才会上传。请妥善保管导出的私人资料。</p>
      <fieldset disabled={busy}>
        {legacy&&!profile&&<button onClick={()=>run(async()=>{
          if(await ask({title:'认领旧版资料',message:'请确认本机旧版资料属于你。认领后，资料将移入当前账号。',action:'确认认领'})){
            const data={profile:legacy,book:loadBook('')};
            restore(data);
            localStorage.removeItem('luckystar.profile.v1');localStorage.removeItem('luckystar.temple.v1');location.reload();
          }
        })}>{tr('认领本机旧版资料')}</button>}
        {profile&&<><button onClick={exportFile}>{tr('导出本机资料')}</button><button onClick={()=>run(()=>cloud('save'))}>{tr('备份到云端')}</button></>}
        <button onClick={()=>run(()=>cloud('load'))}>{tr('从云端恢复')}</button>
        <button onClick={()=>run(()=>cloud('delete'))}>{tr('删除云端存档')}</button>
        {profile&&<button onClick={async()=>{
          if(!await ask({title:'清除本机资料？',message:'将删除当前账号在本机的生辰和全部礼佛记录。此操作无法撤销。',style:'danger',action:'确认清除'}))return;
          localStorage.removeItem(pk);localStorage.removeItem('luckystar.temple.v1.'+uid);
          for(const k of Object.keys(sessionStorage))if(k.startsWith('luckystar.')&&k.endsWith('.'+uid))sessionStorage.removeItem(k);
          location.reload();
        }}>{tr('清除本机资料')}</button>}
      </fieldset>
    </details>
    <p role="status">{message}</p>
  </div>
}
