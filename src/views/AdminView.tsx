import { ask, editValue } from '../components/Decision';
import { AdminTower } from './AdminTower';
import { AdminUsers, UserDetail } from './AdminUsers';
import { FeedbackReview } from './Feedback';
import { HALLS } from '../temple/catalog';
import { useEffect, useState, type FormEvent } from 'react';

type AdminInfo = { username: string };

type Overview = {
  day: string;
  visits: number;
  uniqueIps: number;
  bytesIn: number;
  bytesOut: number;
  hits: number;
  checkins: number;
  exchanges: number;
  exchangeCoins: number;
  regions: { region: string; count: number }[];
};

type VisitReport = {
  geoEnabled: boolean;
  day: string;
  rows: {
    userId: string;
    ip: string;
    region: string;
    visits: number;
    bytesIn: number;
    bytesOut: number;
    firstAt: string;
    lastAt: string;
    users: string[];
    paths: string[];
  }[];
  recent: {
    userId?:string;
    source: string;
    signedInAt?: string;
    at: string;
    ip: string;
    region: string;
    path: string;
    username: string;
    bytesIn: number;
    bytesOut: number;
  }[];
};

type CheckinReport = {
  day: string;
  rows: { userId: string; username: string; at: string; coins: number }[];
  users: {
    userId: string;
    username: string;
    checkedOnDay: boolean;
    total: number;
    lastAt: string;
    lastDay: string;
  }[];
};

type ExchangeReport = {
  day: string;
  rows: { userId: string; username: string; goodsName: string; coins: number; at: string }[];
  users: {
    userId: string;
    username: string;
    balance:number;
    dayCount: number;
    dayCoins: number;
    totalCount: number;
    bag: { id: string; name: string; count: number }[];
  }[];
};

type Tab = 'tower' | 'users' | 'overview' | 'visits' | 'checkins' | 'exchanges' | 'grants' | 'feedback' | 'operations';

async function request<T>(path: string, body?: unknown): Promise<T> {
  const response = await fetch(path, {
    method: body ? 'POST' : 'GET',
    credentials: 'include',
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(typeof data.error === 'string' ? data.error : '请求失败');
  return data as T;
}

function todayKey() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Shanghai' }).format(new Date());
}

function formatTime(value: string) {
  if (!value) return '—';
  return new Intl.DateTimeFormat('zh-CN', {
    timeZone: 'Asia/Shanghai',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(new Date(value));
}

function formatBytes(bytes: number) {
  const value = Math.max(0, Number(bytes) || 0);
  if (value < 1024) return `${value} B`;
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`;
  return `${(value / (1024 * 1024)).toFixed(2)} MB`;
}

export function AdminView() {
  const [reportVersion, refreshReports] = useState(0);
  const [admin, setAdmin] = useState<AdminInfo | null>(null);
  const [ready, setReady] = useState(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [day, setDay] = useState(todayKey);
  const [visitAccount,showAccount] = useState('');
  const [recipientId,setRecipientId] = useState('');
  const [tab, setTab] = useState<Tab>('overview');
  const [overview, setOverview] = useState<Overview | null>(null);
  const [visits, setVisits] = useState<VisitReport | null>(null);
  const [checkins, setCheckins] = useState<CheckinReport | null>(null);
  const [exchanges, setExchanges] = useState<ExchangeReport | null>(null);

  async function loadReports(nextDay = day) {
    const query = `?day=${encodeURIComponent(nextDay)}`;
    const [nextOverview, nextVisits, nextCheckins, nextExchanges] = await Promise.all([
      request<Overview>(`/api/admin/overview${query}`),
      request<VisitReport>(`/api/admin/visits${query}`),
      request<CheckinReport>(`/api/admin/checkins${query}`),
      request<ExchangeReport>(`/api/admin/exchanges${query}`),
    ]);
    setOverview(nextOverview);
    setVisits(nextVisits);
    setCheckins(nextCheckins);
    setExchanges(nextExchanges);
    refreshReports(v=>v+1);
  }

  useEffect(() => {
    request<{ admin: AdminInfo | null }>('/api/admin/me')
      .then(async (data) => {
        setAdmin(data.admin);
        if (data.admin) await loadReports();
      })
      .catch(() => setAdmin(null))
      .finally(() => setReady(true));
  }, []);

  async function login(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const data = await request<{ admin: AdminInfo }>('/api/admin/login', { username, password });
      setAdmin(data.admin);
      setPassword('');
      await loadReports();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : '登录失败');
    } finally {
      setBusy(false);
    }
  }

  async function logout() {
    await request('/api/admin/logout', {});
    setAdmin(null);
    setOverview(null);
  }

  async function changeDay(nextDay: string) {
    setDay(nextDay);
    setBusy(true);
    setError('');
    try {
      await loadReports(nextDay);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : '报表没有取到');
    } finally {
      setBusy(false);
    }
  }

  if (!ready) {
    return (
      <section className="sheet admin-sheet">
        <p className="hint">正在打开后台…</p>
      </section>
    );
  }

  if (!admin) {
    return (
      <section className="sheet admin-sheet narrow">
        <p className="eyebrow">栖云寺</p>
        <h1>后台管理</h1>
        <p className="lead">查看到访 IP、所属区域、访问流量、用户签到和道具兑换。</p>
        <form className="form" onSubmit={login}>
          <label>
            管理员账号
            <input value={username} onChange={(event) => setUsername(event.target.value)} autoComplete="username" />
          </label>
          <label>
            密码
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="current-password"
            />
          </label>
          {error ? <p className="error">{error}</p> : null}
          <button className="primary" type="submit" disabled={busy}>
            {busy ? '正在登录…' : '登录后台'}
          </button>
        </form>
        <p className="hint">
          <a href="/">返回栖云寺</a>
        </p>
      </section>
    );
  }

  return (
    <section className="sheet admin-sheet">
      <div className="view-head">
        <div>
          <p className="eyebrow">栖云寺后台</p>
          <h1>{tab==='users'?'用户管理':tab==='tower'?'延寿塔供奉':'到访与香客'}</h1>
          {tab!=='users' && tab!=='tower' && <p className="lead">查看当天的到访、流量、签到、兑换和金币发放。</p>}
        </div>
        <div className="admin-tools">
          {tab!=='users' && tab!=='tower' && <label>
            日期
            <input type="date" value={day} onChange={(event) => changeDay(event.target.value)} />
          </label>}
          <button className="ghost" type="button" onClick={() => (tab==='users'||tab==='tower')?refreshReports(v=>v+1):changeDay(day)} disabled={busy}>
            刷新
          </button>
          <button className="ghost" type="button" onClick={logout}>
            退出
          </button>
        </div>
      </div>

      <div className="admin-tabs">
        {(
          [
            ['overview', '总览'],
            ['users', '用户管理'],
            ['tower','延寿塔供奉'],
            ['visits', '到访'],
            ['checkins', '签到'],
            ['exchanges', '兑换'],
            ['grants', '发放金币'],
            ['feedback','意见箱'],
            ['operations','运营管理'],
          ] as const
        ).map(([id, label]) => (
          <button key={id} type="button" className={tab === id ? 'on' : ''} onClick={() => {setRecipientId('');setTab(id)}}>
            {label}
          </button>
        ))}
      </div>
      {['overview','users','visits'].includes(tab) && <p className="hint">
        IP 属地仅供参考 · 离线数据来自 <a href="https://db-ip.com/" target="_blank" rel="noreferrer" style={{color:'inherit'}}>DB-IP</a>（CC BY 4.0）
      </p>}
      {error ? <p className="error">{error}</p> : null}

      {tab==='visits' && visitAccount && <UserDetail id={visitAccount} close={()=>showAccount('')}
        onGrant={(id,target)=>{showAccount('');setRecipientId(id);setTab(target??'grants')}}/>}
      {tab==='feedback'&&<FeedbackReview version={reportVersion}/>}
      {tab==='operations'&&<Operations day={day} version={reportVersion}/>}
      {tab==='users' && <AdminUsers version={reportVersion} onGrant={(id,target)=>{setRecipientId(id);setTab(target??'grants')}}/>}
      {tab==='tower' && <AdminTower initialId={recipientId} version={reportVersion}/>}
      {tab === 'grants' && <CoinGrants key={recipientId} initialId={recipientId} day={day} version={reportVersion} />}
      {tab === 'overview' && overview ? (
        <>
          <div className="admin-cards">
            <article>
              <small>到访次数</small>
              <b>{overview.visits}</b>
            </article>
            <article>
              <small>独立 IP</small>
              <b>{overview.uniqueIps}</b>
            </article>
            <article>
              <small>访问流量</small>
              <b>{formatBytes(overview.bytesIn + overview.bytesOut)}</b>
            </article>
            <article>
              <small>签到人数</small>
              <b>{overview.checkins}</b>
            </article>
            <article>
              <small>兑换次数</small>
              <b>{overview.exchanges}</b>
            </article>
            <article>
              <small>兑换金币</small>
              <b>{overview.exchangeCoins}</b>
            </article>
          </div>
          <h2>区域分布</h2>
          {overview.regions.length ? (
            <ul className="ledger">
              {overview.regions.map((item) => (
                <li key={item.region}>
                  <span>{item.region}</span>
                  <b>{item.count}</b>
                </li>
              ))}
            </ul>
          ) : (
            <p className="hint">这一天还没有到访记录。</p>
          )}
        </>
      ) : null}

      {tab === 'visits' && visits ? (
        <>
          <h2>按账号与 IP 汇总</h2>
          <p className="hint">同一 IP 下的不同账号分开统计。游客按 IP 合并，次数为页面到访次数。区域按 IP 估算。</p>
          {visits.geoEnabled === false && <p className="hint">属地库暂不可用，内网地址不查询属地。</p>}
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>IP</th>
                  <th>所属区域</th>
                  <th>次数</th>
                  <th>流量</th>
                  <th>香客</th>
                  <th>最近到访</th>
                </tr>
              </thead>
              <tbody>
                {visits.rows.map((row) => (
                  <tr key={JSON.stringify([row.ip,row.userId,row.users])}>
                    <td>{row.ip}</td>
                    <td>{row.region}</td>
                    <td>{row.visits}</td>
                    <td>{formatBytes(row.bytesIn + row.bytesOut)}</td>
                    <td>{row.userId ? <button className="admin-user-link" onClick={()=>showAccount(row.userId)}>{row.users.join('、')||row.userId}</button> : row.users.join('、')||'游客'}</td>
                    <td>{formatTime(row.lastAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!visits.rows.length ? <p className="hint">这一天还没有到访记录。</p> : null}
          <h2>最近到访</h2>
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>时间</th>
                  <th>IP</th>
                  <th>IP 来源</th>
                  <th>区域</th>
                  <th>页面</th>
                  <th>香客</th>
                </tr>
              </thead>
              <tbody>
                {visits.recent.map((row,index) => (
                  <tr key={row.at + row.ip + index}>
                    <td>{formatTime(row.at)}</td>
                    <td>{row.ip}</td>
                    <td>{row.source === 'socket' ? '直连地址' : row.source || '历史未记录'}</td>
                    <td>{row.region}</td>
                    <td>{row.path}</td>
                    <td>{row.userId ? <button className="admin-user-link" onClick={()=>showAccount(row.userId!)}>{row.username||row.userId}</button> : row.username||'游客'}{row.signedInAt && <small>（到访后登录）</small>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : null}

      {tab === 'checkins' && checkins ? (
        <>
          <h2>当日签到</h2>
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>用户</th>
                  <th>时间</th>
                  <th>金币</th>
                </tr>
              </thead>
              <tbody>
                {checkins.rows.map((row) => (
                  <tr key={row.userId + row.at}>
                    <td>{row.username}</td>
                    <td>{formatTime(row.at)}</td>
                    <td>+{row.coins}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!checkins.rows.length ? <p className="hint">这一天还没有人签到。</p> : null}
          <h2>每个用户的签到</h2>
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>用户</th>
                  <th>当日</th>
                  <th>累计</th>
                  <th>最近签到</th>
                </tr>
              </thead>
              <tbody>
                {checkins.users.map((row) => (
                  <tr key={row.userId}>
                    <td>{row.username}</td>
                    <td>{row.checkedOnDay ? '已签到' : '未签到'}</td>
                    <td>{row.total}</td>
                    <td>{row.lastDay || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : null}

      {tab === 'exchanges' && exchanges ? (
        <>
          <h2>当日兑换</h2>
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>用户</th>
                  <th>道具</th>
                  <th>金币</th>
                  <th>时间</th>
                </tr>
              </thead>
              <tbody>
                {exchanges.rows.map((row) => (
                  <tr key={row.userId + row.at + row.goodsName}>
                    <td>{row.username}</td>
                    <td>{row.goodsName}</td>
                    <td>{row.coins}</td>
                    <td>{formatTime(row.at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!exchanges.rows.length ? <p className="hint">这一天还没有兑换。</p> : null}
          <h2>每个用户的兑换</h2>
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>用户</th>
                  <th>当日次数</th>
                  <th>当日金币</th>
                  <th>累计次数</th>
                  <th>当前背包</th>
                </tr>
              </thead>
              <tbody>
                {exchanges.users.map((row) => (
                  <tr key={row.userId}>
                    <td>{row.username}</td>
                    <td>{row.dayCount}</td>
                    <td>{row.dayCoins}</td>
                    <td>{row.totalCount}</td>
                    <td>{row.bag.length ? row.bag.map((item) => `${item.name}×${item.count}`).join('、') : '空'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : null}
    </section>
  );
}

type GrantReport = {
  users: {id:string; username:string; balance:number}[];
  rows: {id:string; username:string; amount:number; operator:string; note:string; at:string}[];
};
type Draft = {userId:string; amount:number; note:string; requestId:string};

function CoinGrants({day, version, initialId}: {day:string; version:number; initialId:string}) {
  const [report,setReport] = useState<GrantReport>();
  const [revision,refresh] = useState(0);
  const [search,setSearch] = useState('');
  const [selected,select] = useState(initialId);
  const [draft,setDraft] = useState<Draft>();
  const [pending,setPending] = useState(false);
  const [message,setMessage] = useState('');
  const [error,setError] = useState('');
  const recipient = report?.users.find(u=>u.id===selected);
  const matches = report?.users.filter(u=>u.username.toLowerCase().includes(search.trim().toLowerCase()));
  useEffect(()=>{
    let cancelled = false;
    setError('');
    request<GrantReport>('/api/admin/grants?day='+encodeURIComponent(day))
      .then(data=>{ if (!cancelled) setReport(data); })
      .catch(err=>{ if (!cancelled) { setReport(undefined); setError(err.message); } });
    return ()=>{ cancelled=true; };
  },[day, version, revision]);

  function review(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!recipient) return;
    const form = new FormData(event.currentTarget);
    const amount = Number(form.get('amount'));
    if (!Number.isSafeInteger(amount) || amount<1 || !Number.isSafeInteger(recipient.balance+amount)) {
      setError('请填写有效的正整数。');
      return;
    }
    const requestId = Array.from(crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,'0')).join('');
    setMessage('');
    setError('');
    setDraft({requestId, userId:recipient.id, amount, note:String(form.get('note') || '').trim()});
  }

  async function submit() {
    if (!draft || !recipient || pending) return;
    setPending(true);
    setError('');
    try {
      const result = await request<{balance:number;day:string}>('/api/admin/grants',draft);
      setMessage(result.day+' 已向 '+recipient.username+' 发放 '+draft.amount+' 金币，当前余额 '+result.balance+'。');
      setDraft(undefined);
      select('');
      setSearch('');
      refresh(v=>v+1);
    } catch (err) {
      setError(err instanceof TypeError ? '连接中断，可直接重试同一笔发放。' : err instanceof Error ? err.message : '发放失败');
    } finally { setPending(false); }
  }

  return <section className="coin-grants">
    <h2>发放金币</h2>
    <p className="hint">确认后立即到账。上方日期仅用于查询发放记录。</p>
    {message && <p role="status">{message}</p>}
    {error && <p role="alert" className="error">{error}</p>}
    {report && <>
      <form className="form" onSubmit={review}>
        <fieldset disabled={!!draft}>
          <label>查找用户<input type="search" placeholder="输入用户名" value={search} onChange={e=>{setSearch(e.target.value);select('')}} /></label>
          <label>收款用户<select required value={selected} onChange={e=>select(e.target.value)}>
            <option value="">{matches?.length ? '请选择用户' : '暂无匹配用户'}</option>
            {matches?.map(u=><option key={u.id} value={u.id}>{u.username} · 余额 {u.balance}</option>)}
          </select></label>
          <label>发放数量<input key={selected} name="amount" type="number" inputMode="numeric" required min="1" step="1" placeholder="正整数" /></label>
          <label>内部备注<input key={'note'+selected} name="note" maxLength={100} placeholder="选填，仅后台可见" /></label>
        </fieldset>
        {!draft && <button type="submit" className="primary" disabled={!recipient}>核对发放</button>}
      </form>
      {draft && recipient && <div className="grant-review">
        <p>向 <strong>{recipient.username}</strong> 发放 <strong>{draft.amount}</strong> 金币，预计余额 {recipient.balance} → {recipient.balance+draft.amount}。</p>
        <button className="ghost" disabled={pending} onClick={()=>setDraft(undefined)}>返回修改</button>
        <button className="primary" disabled={pending} onClick={submit}>{pending?'发放中…':'确认发放'}</button>
      </div>}
      <h2>{day} 发放记录</h2>
      {!report.rows.length ? <p className="hint">当日暂无发放记录。</p> : <div className="admin-table-wrap">
        <table className="admin-table">
          <thead><tr><th>时间</th><th>用户</th><th>金币</th><th>操作人</th><th>内部备注</th></tr></thead>
          <tbody>{report.rows.map(row=><tr key={row.id}>
            <td>{formatTime(row.at)}</td><td>{row.username}</td><td>+{row.amount}</td><td>{row.operator}</td><td>{row.note || '—'}</td>
          </tr>)}</tbody>
        </table>
      </div>}
    </>}
  </section>;
}

type Dashboard={
  active:number;prior:number;returning:number;joined:number;uptime:number;
  metrics:{requests:number;totalMs:number;errors:number};
  announcement:string; event:string; rewards:Record<string,number>;
  goods:{id:string;name:string;coins:number;sold:number;used:number;stock:number}[];
  halls:Record<string,{visit:number;bow:number}>;
  backups:string[]; audit:{at:string;operator:string;field:string;key?:string;value:string|number}[];
};
function Operations({day,version}:{day:string;version:number}){
  const [data,setData]=useState<Dashboard>();
  const [message,setMessage]=useState('');
  const [busy,setBusy]=useState(false);
  const [revision,refresh]=useState(0);
  const endpoint='/api/admin/operations';
  useEffect(()=>{
    let live=true;
    request<Dashboard>(endpoint+'?day='+day).then(d=>{if(live)setData(d)}).catch(e=>{if(live)setMessage(e.message)});
    return ()=>{live=false};
  },[day,version,revision]);
  async function change(field:string,key='',initial:string|number=''){
    let text:string|null='';
    if(field==='backup'){
      if(!await ask({title:'备份数据库',message:'立即生成一份当前数据库的备份，完成后可在备份记录中查看。',action:'确认备份'}))return;
    }else{
      const integer=field==='prices'||field==='rewards';
      const subject=field==='prices'?data?.goods.find(g=>g.id===key)?.name:labels[key];
      text=await editValue({
        title:integer?subject+' · '+labels[field]:field==='calendar'?'设置当日活动':'编辑首页公告',
        message:integer?'保存后对后续操作生效。':field==='calendar'?day+' · 留空可取消当日活动。':'留空可撤下当前公告。',
        action:'保存更改',
      },{integer,label:integer?'金币数（1 至 10000）':labels[field]+'（最多 100 字）',initial:String(initial)});
      if(text===null)return;
    }
    setBusy(true);
    try{
      await request(endpoint,{field,key,value:field==='announcement'||field==='calendar'?text:Number(text)});
      setMessage('操作已完成');refresh(n=>n+1);
    }catch(e){setMessage(e instanceof Error?e.message:'操作未完成')}finally{setBusy(false)}
  }
  const labels:Record<string,string>={calendar:'节日活动',login:'会话',register:'注册',inviter:'邀请',checkin:'签到',prices:'调整价格',rewards:'调整奖励',backup:'备份',announcement:'公告'};
  if(!data)return <p>{message||'读取中…'}</p>;
  const {metrics}=data;
  return <section className="sheet operations">
    <h2>运营概览 · {day}</h2>
    <p>新增 {data.joined} 人　活跃账号 {data.active} 人　昨日活跃用户回访 {data.returning} / {data.prior}</p>
    <p>服务运行 {Math.floor(data.uptime/60)} 分钟 · 接口 {metrics.requests} 次 · 服务异常 {metrics.errors} 次 · 平均 {Math.round(metrics.totalMs/Math.max(1,metrics.requests))} ms</p>
    <p role="status">{message}</p>
    <details><summary>各殿到访与礼拜</summary>{HALLS.map(h=><p key={h.id}>{h.name}　到访 {data.halls[h.id]?.visit||0}　礼拜 {data.halls[h.id]?.bow||0}</p>)}</details>
    <details><summary>供品销量、使用与定价</summary>{data.goods.map(g=><p key={g.id}>
      <button disabled={busy} onClick={()=>change('prices',g.id,g.coins)}>{g.name} · {g.coins} 金币</button>　当日兑换 {g.sold} · 使用 {g.used} · 当前持有 {g.stock}
    </p>)}</details>
    <details><summary>奖励与公告</summary>
      {Object.entries(data.rewards).map(([id,value])=><button key={id} disabled={busy} onClick={()=>change('rewards',id,value)}>{labels[id]} +{value}</button>)}
      <p>{data.announcement||'暂无公告'}</p><button disabled={busy} onClick={()=>change('announcement','',data.announcement)}>编辑公告</button>
      <p>{day} · {data.event||'未安排节日活动'}</p>
      <button disabled={busy} onClick={()=>change('calendar',day,data.event)}>设置当日活动</button>
      <p>按北京时间显示，当日活动优先于常驻公告。</p>
    </details>
    <details><summary>数据库备份</summary><button disabled={busy} onClick={()=>change('backup')}>立即备份</button>
      <p>自动保留最近七份每日备份。恢复时请先停止服务，按维护文档操作。</p>
      {data.backups.map(n=><p key={n}>{n}</p>)}
    </details>
    <details><summary>设置与备份记录</summary>{data.audit.map((r,i)=><p key={i}>{formatTime(r.at)} · {r.operator} · {labels[r.field]} {r.key} · {r.value}</p>)}</details>
  </section>
}
