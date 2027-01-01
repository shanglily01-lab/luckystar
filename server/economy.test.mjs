import test from 'node:test';
import assert from 'node:assert/strict';
import { copyFile, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

test('同机代理、多层代理和直接访问的 IP 来源',async()=>{
  const {clientAddress,normalizeIp,isPrivateIp}=await import('./visits.mjs');
  const old=process.env.LUCKYSTAR_TRUST_PROXY;
  const read=(remoteAddress,headers)=>clientAddress({socket:{remoteAddress},headers});
  const headers={'x-forwarded-for':'192.0.2.7, 203.0.113.12'};
  try {
    delete process.env.LUCKYSTAR_TRUST_PROXY;
    assert.deepEqual(read('::1',headers),{ip:'203.0.113.12',source:'X-Forwarded-For'});
    assert.equal(read('::ffff:127.0.0.1',{'x-real-ip':'[2001:db8::1]:8080'}).ip,'2001:db8::1');
    assert.equal(read('192.168.1.9',headers).ip,'192.168.1.9');
    assert.equal(read('127.0.0.1',{'x-forwarded-for':'not-an-ip'}).ip,'127.0.0.1');
    process.env.LUCKYSTAR_TRUST_PROXY='0';
    assert.equal(read('::1',headers).ip,'127.0.0.1');
    process.env.LUCKYSTAR_TRUST_PROXY='203.0.113.12';
    assert.equal(read('::1',headers).ip,'192.0.2.7');
    assert.equal(normalizeIp('::ffff:c000:201'),'192.0.2.1');
    assert.ok(isPrivateIp('FD00::1') && isPrivateIp('100.64.0.1'));
  } finally {
    if(old===undefined)delete process.env.LUCKYSTAR_TRUST_PROXY;
    else process.env.LUCKYSTAR_TRUST_PROXY=old;
  }
});

// The store persists beside its module. Never load a developer's live database in tests.
test('temple rewards, inventory and usage', async t => {
  const root = await mkdtemp(join(tmpdir(), 'luckystar-economy-'));
  delete process.env.LUCKYSTAR_DATA_DIR;
  for (const file of ['store.mjs','database.mjs','economy.mjs','visits.mjs']) {
    await copyFile(new URL(file, import.meta.url), join(root,file));
  }
  process.env.LUCKYSTAR_ADMIN_USER = 'manager';
  delete process.env.LUCKYSTAR_ADMIN_PASSWORD;
  const store = await import(pathToFileURL(join(root,'store.mjs')).href);
  const database=await import(pathToFileURL(join(root,'database.mjs')).href);
  t.after(async()=>{store.flushTraffic();database.closeDatabase(); await rm(root,{recursive:true,force:true})});
  const signup = (username, inviteCode) => store.register({username, email:username+'@example.test', password:'testing-only', inviteCode});
  await t.test('only the separate administrator login accepts reserved accounts', async () => {
    let generated;
    store.prepareAdmin(value => { generated = value; });
    assert.ok(generated?.length >= 32);
    for (const name of ['ADMIN',' admin ','Ａｄｍｉｎ','Manager']) {
      await assert.rejects(signup(name), {status:400});
      await assert.rejects(store.login({username:name,password:generated}), {status:401});
    }
    await assert.rejects(store.adminLogin({username:'manager',password:'qiyun-admin'}), {status:401});
    const previous = await store.adminLogin({username:'manager',password:generated});
    process.env.LUCKYSTAR_ADMIN_PASSWORD = 'test-custom-password';
    store.prepareAdmin(() => assert.fail('Unexpected password rotation'));
    assert.equal(store.adminUser(previous.token), null);
    delete process.env.LUCKYSTAR_ADMIN_PASSWORD;
    store.prepareAdmin(() => assert.fail('Must preserve custom password'));
  });
  await store.addTraffic({bytesIn:100,bytesOut:200});
  const gift = state => Object.fromEntries(state.bag.filter(g=>g.count).map(g=>[g.id,g.count]));
  const welcome = {incense:3, water:3, paper:3};
  const a = await signup('first');
  const result = await store.activate(a.token);
  const user = store.sessionUser(result.token);
  const current = () => store.snapshot(user);
  assert.equal(current().balance,50);
  assert.deepEqual(gift(current()),welcome);
  const b = await signup('second',current().user.inviteCode);
  assert.equal(current().balance,50);
  const second = await store.verifyCode({email:b.email, code:b.code});
  await t.test('到访按页面关联登录，不能按共享 IP 合并账号',async()=>{
    const ip = '192.168.1.12';
    const guest = await store.recordVisit({ip,path:'/?invite=hidden'});
    await store.recordVisit({ip});
    await store.recordVisit({ip,user,receipt:guest.id});
    await store.recordVisit({ip,user,receipt:guest.id});
    await store.recordVisit({ip,user:store.sessionUser(second.token),receipt:guest.id});
    const report = store.adminVisits();
    assert.equal(report.rows.length,3);
    assert.deepEqual(report.recent.map(row=>row.username),['second','','first']);
    assert.ok(report.recent[2].signedInAt);
    assert.ok(report.recent.every(row=>row.path==='/' && row.region==='本机或内网'));
    assert.equal(store.adminOverview().uniqueIps,1);
    assert.equal(store.adminOverview().visits,3);
    const other = await store.recordVisit({ip:'10.0.0.1',user,receipt:guest.id});
    assert.notEqual(other.id,guest.id);
  });
  await t.test('属地失败后可重试，成功后复用缓存',async()=>{
    const ip='203.0.113.21';
    const previous=process.env.LUCKYSTAR_GEO_URL;
    const original=globalThis.fetch;
    try {
      delete process.env.LUCKYSTAR_GEO_URL;
      assert.equal((await store.recordVisit({ip})).region,'未启用属地查询');
      process.env.LUCKYSTAR_GEO_URL='https://example.invalid/{ip}';
      let requests=0;
      globalThis.fetch=async()=>++requests===1 ? new Response(null,{status:503}) :
        Response.json({status:'success',query:ip,country:'中国',regionName:'浙江',city:'杭州'});
      await store.recordVisit({ip});
      await new Promise(resolve=>setImmediate(resolve));
      assert.equal(store.adminVisits().recent[0].region,'未知区域');
      await store.recordVisit({ip});
      await new Promise(resolve=>setImmediate(resolve));
      assert.equal(store.adminVisits().recent[0].region,'中国 浙江 杭州');
      await store.recordVisit({ip});
      assert.equal(requests,2);
    } finally {
      globalThis.fetch=original;
      if(previous===undefined)delete process.env.LUCKYSTAR_GEO_URL;
      else process.env.LUCKYSTAR_GEO_URL=previous;
    }
  });
  assert.equal(second.snapshot.balance,50);
  assert.deepEqual(gift(second.snapshot),welcome);
  await t.test('用户管理分离登录与到访，按历史地址查询，不暴露认证资料',async()=>{
    const address={ip:'192.168.1.20',source:'X-Real-IP'};
    store.recordActivity(user.id,'login',address);
    store.recordActivity(user.id,'enter',{...address,ip:'10.1.1.8'},'mahavira');
    const users=store.adminAccounts({q:'10.1.1.8'});
    assert.equal(users.total,1);
    assert.equal(users.rows[0].login.ip,address.ip);
    assert.equal(users.stats.today,1);
    assert.equal(store.adminAccounts({q:'FIRST@EXAMPLE.TEST'}).total,1);
    assert.equal(store.adminAccounts({status:'today'}).total,1);
    const detail=store.adminAccount(user.id);
    assert.equal(detail.login.source,address.source);
    assert.equal(detail.timeline.filter(e=>e.kind==='enter').length,1);
    assert.deepEqual(detail.invited,['second']);
    assert.equal(detail.email,'f***@example.test');
    for(const key of ['hash','salt','token','codeHash','activationHash']) assert.ok(!(key in detail));
    assert.throws(()=>store.adminAccount('missing'),{status:404});
  });
  await store.activate(a.token);
  assert.equal(current().balance,70);
  assert.deepEqual(gift(current()),welcome);
  const checks = await Promise.allSettled([store.checkin(user), store.checkin(user)]);
  assert.equal(checks.filter(c=>c.status==='fulfilled').length,1);
  assert.equal(current().balance,80);
  const buy = id => store.exchangeTemple(user,id);
  const use = (id,hall) => store.consumeTemple(user,id,hall);
  const count = id => current().bag.find(g=>g.id===id).count;
  for (const id of Object.keys(welcome)) await use(id,'maitreya');
  await store.activate(a.token);
  assert.deepEqual(gift(current()),{incense:2,water:2,paper:2});
  assert.equal(current().balance,80);
  await assert.rejects(buy('shrine'),{status:403});
  await assert.rejects(use('shrine','tower'),{status:403});
  await buy('flower');
  assert.equal(current().balance,75);
  assert.equal(count('flower'),1);
  await assert.rejects(use('flower','tower'));
  await assert.rejects(use('flower','pool'));
  await use('flower','guanyin');
  assert.equal(count('flower'),0);
  assert.equal(current().balance,75);
  await assert.rejects(use('flower','guanyin'));
  await buy('oil');
  await buy('oil');
  await use('oil','mahavira');
  const expiry = Date.parse(current().lights[0].until);
  await use('oil','mahavira');
  assert.equal(current().lights.length,1);
  assert.equal(Date.parse(current().lights[0].until)-expiry,7*86400000);
  assert.equal(current().itemUses.length,6);
  await assert.rejects(buy('memorial'),{status:402});
  assert.equal(count('memorial'),0);
  assert.equal(current().balance,35);
  const other = store.sessionUser(second.token);
  assert.equal(store.snapshot(other).itemUses.length,0);
  for (const name of ['third','fourth','fifth','sixth','seventh','eighth','ninth']) {
    await store.activate((await signup(name,second.snapshot.user.inviteCode)).token);
  }
  await store.exchangeTemple(other,'figure-guanyin');
  await assert.rejects(store.exchangeTemple(other,'figure-guanyin'),{status:409});
  await store.consumeTemple(other,'figure-guanyin','personal');
  await assert.rejects(store.exchangeTemple(other,'figure-guanyin'),{status:409});
  assert.deepEqual(store.snapshot(other).figures,['figure-guanyin']);
  await t.test('批量兑换与消费请求可安全重试',async()=>{
    const id='ab'.repeat(16);
    const purchase=()=>store.exchangeTemple(user,'incense',2,id,5);
    await Promise.all([purchase(),purchase()]);
    assert.equal(current().balance,25);
    assert.equal(count('incense'),4);
    await assert.rejects(store.exchangeTemple(user,'incense',1,id),{status:409});
    const take=()=>store.consumeTemple(user,'incense','guanyin',id);
    await Promise.all([take(),take()]);
    assert.equal(count('incense'),3);
    assert.equal(store.archive(user).revision,0);
    await store.archive(user,{data:{profile:{name:'test'},book:{rites:[]}},revision:0});
    await assert.rejects(store.archive(user,{data:null,revision:0}),{status:409});
    assert.equal(store.archive(other).data,null);
    await store.archive(user,{data:null,revision:1});
    assert.equal(store.archive(user).data,null);
    assert.ok(database.backup(true));
    assert.ok(store.operations().goods.length);
  });
  await t.test('admin credits are authenticated, positive and idempotent', async adminTest => {
    const grant = { userId:user.id, amount:25, requestId:'ab'.repeat(16), note:'test credit' };
    await assert.rejects(store.grantCoins(result.token,grant),{status:401});
    const {token} = await store.adminLogin({
      username:'manager',
      password:'test-custom-password',
    });
    for (const amount of [0,-1,1.5,'25',Number.MAX_SAFE_INTEGER]) {
      await assert.rejects(store.grantCoins(token,{...grant,amount}),{status:400});
    }
    await assert.rejects(store.grantCoins(token,{...grant,userId:'missing'}),{status:404});
    const [first,second] = await Promise.all([store.grantCoins(token,grant),store.grantCoins(token,grant)]);
    assert.deepEqual(first,second);
    assert.equal(current().balance,50);
    assert.equal(current().ledger[0].reason,'管理员发放');
    assert.equal(current().ledger[0].note,undefined);
    await assert.rejects(store.grantCoins(token,{...grant,amount:50}),{status:409});
    await adminTest.test('tower tickets are private, single-use and independent of coins',async()=>{
      const grant={action:'grant',months:1,userId:user.id,requestId:'12'.repeat(16)};
      await assert.rejects(store.manageTower('invalid',grant),{status:401});
      assert.deepEqual(store.towerView(null).plans.map(p=>p.coins),[100,290,990,2680,9990]);
      for (const coins of [0,-1,1.5,undefined]) await assert.rejects(store.manageTower(token,{action:'price',months:1,coins}),{status:400});
      await Promise.all([store.manageTower(token,grant),store.manageTower(token,grant)]);
      const view=store.towerView(user);
      assert.equal(view.tickets.length,1);
      const offer={action:'offer',userId:user.id,ticketId:view.tickets[0].id,slot:2351,deity:'guanyin',relation:'本人',name:'private',prayer:'secret',hope:'平安'};
      await assert.rejects(store.towerAction(other,{...offer,userId:other.id}),{status:409});
      await assert.rejects(store.towerAction(user,{...offer,slot:2352}),{status:400});
      await assert.rejects(store.towerAction(user,{...offer,name:' '}),{status:400});
      await assert.rejects(store.towerAction(user,{...offer,birth:'2035-13'}),{status:400});
      const memorial={...offer,kind:'memorial',hope:'往生净土',prayer:'愿离苦得乐。'};
      await assert.rejects(store.towerAction(user,memorial),{status:400});
      await assert.rejects(store.towerAction(user,{...memorial,relation:'祖母',hope:'延寿'}),{status:400});
      await assert.rejects(store.towerAction(user,{...memorial,relation:'祖母',kind:'living'}),{status:400});
      const {mine:[s]}=await store.towerAction(user,offer);
      assert.equal(s.kind,'living');
      const personId=s.personId;
      assert.ok(personId);
      assert.ok(!JSON.stringify(store.towerView(user)).includes('private'));
      assert.deepEqual(store.towerView(other).people,[]);
      assert.ok(Date.parse(s.until)>Date.now());
      assert.deepEqual(store.towerView(null).others,[{slot:2351,deity:'guanyin'}]);
      assert.deepEqual(store.towerView(other).mine,[]);
      await assert.rejects(store.towerAction(user,{...offer,slot:0}),{status:409});
      await store.manageTower(token,{...grant,userId:other.id,requestId:'34'.repeat(16)});
      const again={...offer,userId:other.id,ticketId:store.towerView(other).tickets[0].id};
      await assert.rejects(store.towerAction(other,again),{status:409});
      await assert.rejects(store.towerAction(other,{action:'withdraw',userId:other.id,shrineId:s.id}),{status:409});
      const renew={action:'renew',userId:user.id,shrineId:s.id};
      for(const months of [3,0]){
        await store.manageTower(token,{...grant,months,requestId:String(months).repeat(32)});
        const updated=await store.towerAction(user,{...renew,ticketId:store.towerView(user).tickets[0].id});
        if(months)assert.ok(updated.mine[0].until>s.until);
        else assert.equal(updated.mine[0].until,null);
      }
      await store.towerAction(user,{...renew,action:'withdraw'});
      await assert.rejects(store.towerAction(other,{...again,personId}),{status:400});
      const saved=await store.towerAction(other,{...again,kind:'memorial',relation:'祖母',hope:'往生净土',prayer:'愿离苦得乐。',birth:'1998-08'});
      assert.equal(saved.mine[0].kind,'memorial');
      assert.deepEqual(store.towerView(null).others,[{slot:2351,deity:'guanyin'}]);
      await store.manageTower(token,{...grant,requestId:'56'.repeat(16)});
      const repeat=await store.towerAction(user,{...offer,slot:0,name:undefined,personId,ticketId:store.towerView(user).tickets[0].id});
      assert.equal(repeat.people.length,1);
      assert.equal(repeat.mine.at(-1).personId,personId);
      assert.ok(!JSON.stringify(store.towerReport()).includes('1998-08'));
      assert.equal(store.towerView(user).tickets.length,0);
      assert.equal(current().balance,50);
    });
    const admin=store.adminUser(token);
    await store.changeSetting(admin,{field:'calendar',key:first.day,value:'供灯祈福'});
    assert.equal(current().announcement,'供灯祈福');
    await store.changeSetting(admin,{field:'prices',key:'incense',value:8});
    await assert.rejects(store.exchangeTemple(user,'incense',1,'cd'.repeat(16),5),{status:409});
    assert.equal(current().balance,50);
    await assert.rejects(store.changeSetting(admin,{field:'prices',key:'shrine',value:1}),{status:400});
    const report = store.adminGrants(first.day);
    assert.equal(report.rows.length,1);
    assert.equal(report.rows[0].note,grant.note);
    assert.equal(report.users.find(u=>u.id===user.id).balance,50);
    await adminTest.test('feedback is private and only an accepted entry rewards its author once',async()=>{
      for(const text of [' ', '字'.repeat(501)]) await assert.rejects(store.submitFeedback(user,{text}),{status:400});
      const [row]=await store.submitFeedback(user,{text:' 增加阅读模式 ',status:'accepted'});
      assert.equal(row.status,'pending');
      assert.equal(store.myFeedback({id:'other'}).length,0);
      await assert.rejects(store.submitFeedback(user,{text:'增加阅读模式'}),{status:409});
      const decision={id:row.id,status:'accepted',reward:999,userId:'other'};
      await assert.rejects(store.reviewFeedback(result.token,decision),{status:401});
      await Promise.all([store.reviewFeedback(token,decision),store.reviewFeedback(token,decision)]);
      assert.equal(current().balance,100);
      assert.equal(store.myFeedback(user)[0].reward,50);
      assert.equal(store.myFeedback(user)[0].operator,undefined);
      assert.equal(store.coinLog(user).filter(r=>r.reason==='意见采纳奖励').length,1);
      await assert.rejects(store.reviewFeedback(token,{id:row.id,status:'declined'}),{status:409});
      const [other]=await store.submitFeedback(user,{text:'另一条'});
      await store.reviewFeedback(token,{id:other.id,status:'declined'});
      assert.equal(current().balance,100);
    });
    await adminTest.test('金币供奉、续供按后台定价单次结算，失败不扣款',async()=>{
      const offer={userId:user.id,action:'offer',payment:'coins',months:1,coins:100,requestId:'bc'.repeat(16),
        slot:1,deity:'maitreya',relation:'本人',name:'供奉',prayer:'安康',hope:'平安'};
      await assert.rejects(store.towerAction(user,{...offer,coins:1}),{status:409});
      await assert.rejects(store.towerAction(user,{...offer,slot:0}),{status:409});
      await assert.rejects(store.towerAction(user,{...offer,months:3,coins:290}),{status:402});
      assert.equal(current().balance,100);
      const [first,retry]=await Promise.all([store.towerAction(user,offer),store.towerAction(user,offer)]);
      assert.deepEqual(first,retry);
      assert.equal(first.balance,0);
      assert.equal(store.coinLog(user)[0].delta,-100);
      assert.equal(store.towerReport().orders[0].coins,100);
      const row=first.mine.at(-1);
      await store.manageTower(token,{action:'price',months:1,coins:10});
      await store.grantCoins(token,{...grant,requestId:'ba'.repeat(16)});
      const renew={...offer,action:'renew',shrineId:row.id,expectedUntil:row.until,requestId:'ab'.repeat(16)};
      await assert.rejects(store.towerAction(user,renew),{status:409});
      const result=await store.towerAction(user,{...renew,coins:10});
      assert.ok(result.mine.at(-1).until>row.until);
      await assert.rejects(store.towerAction(user,{...renew,coins:10,requestId:'cd'.repeat(16)}),{status:409});
      assert.equal(current().balance,15);
    });
    await store.adminLogout(token);
    await assert.rejects(store.grantCoins(token,grant),{status:401});
  });
});
