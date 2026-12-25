import test from 'node:test';
import assert from 'node:assert/strict';
import { copyFile, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

// The store persists beside its module. Never load a developer's live database in tests.
test('temple rewards, inventory and usage', async t => {
  const root = await mkdtemp(join(tmpdir(), 'luckystar-economy-'));
  t.after(() => rm(root, {recursive:true, force:true}));
  for (const file of ['store.mjs','economy.mjs','visits.mjs']) {
    await copyFile(new URL(file, import.meta.url), join(root,file));
  }
  const store = await import(pathToFileURL(join(root,'store.mjs')).href);
  const signup = (username, inviteCode) => store.register({username, email:username+'@example.test', password:'testing-only', inviteCode});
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
  assert.equal(second.snapshot.balance,50);
  assert.deepEqual(gift(second.snapshot),welcome);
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
  await t.test('admin credits are authenticated, positive and idempotent', async () => {
    const grant = { userId:user.id, amount:25, requestId:'ab'.repeat(16), note:'test credit' };
    await assert.rejects(store.grantCoins(result.token,grant),{status:401});
    const {token} = await store.adminLogin({
      username:process.env.LUCKYSTAR_ADMIN_USER || 'admin',
      password:process.env.LUCKYSTAR_ADMIN_PASSWORD || 'qiyun-admin',
    });
    for (const amount of [0,-1,1.5,'25',Number.MAX_SAFE_INTEGER]) {
      await assert.rejects(store.grantCoins(token,{...grant,amount}),{status:400});
    }
    await assert.rejects(store.grantCoins(token,{...grant,userId:'missing'}),{status:404});
    const [first,second] = await Promise.all([store.grantCoins(token,grant),store.grantCoins(token,grant)]);
    assert.deepEqual(first,second);
    assert.equal(current().balance,60);
    assert.equal(current().ledger[0].reason,'管理员发放');
    assert.equal(current().ledger[0].note,undefined);
    await assert.rejects(store.grantCoins(token,{...grant,amount:50}),{status:409});
    const report = store.adminGrants(first.day);
    assert.equal(report.rows.length,1);
    assert.equal(report.rows[0].note,grant.note);
    assert.equal(report.users.find(u=>u.id===user.id).balance,60);
    await store.adminLogout(token);
    await assert.rejects(store.grantCoins(token,grant),{status:401});
  });
});
