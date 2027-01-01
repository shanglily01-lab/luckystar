import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, rmSync, readFileSync, writeFileSync, readdirSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {spawnSync} from 'node:child_process';
import {todayKey} from './economy.mjs';

test('离线补全到访与登录记录，保留已知属地，重启不重复写入', t=>{
  const dir=mkdtempSync(join(tmpdir(),'temple-geo-'));
  t.after(()=>rmSync(dir,{force:true,recursive:true}));
  const day=todayKey();
  const visits=[
    {day,ip:'223.5.5.5',region:'未启用属地查询'},
    {day,ip:'223.5.5.5',region:'原有属地'},
    {day,ip:'2001:4860:4860::8888',region:'查询中'},
    {day,ip:'192.168.0.1'},
  ];
  writeFileSync(join(dir,'db.json'),JSON.stringify({users:[],ledger:[],bags:[],visits}));
  for (const first of [true,false]) {
    const probe=spawnSync(process.execPath,['--input-type=module','-e',`
      import assert from 'node:assert/strict';
      import {loadOfflineGeo} from './server/offlineGeo.mjs';
      import {backfillRegions,adminVisits} from './server/store.mjs';
      import {logActivity,activityFor} from './server/database.mjs';
      globalThis.fetch=()=>{throw Error('不应联网')};
      if (${first}) {
        logActivity('test','login','','8.8.8.8','socket','未知区域');
        logActivity('test','login','','8.8.8.8','socket','已有记录');
      }
      await loadOfflineGeo();
      assert.equal(backfillRegions(),${first?4:0});
      const rows=adminVisits('${day}').recent.reverse();
      assert.match(rows[0].region,/^中国/);
      assert.equal(rows[1].region,'原有属地');
      assert.match(rows[2].region,/^美国/);
      assert.equal(rows[3].region,'本机或内网');
      const events=activityFor('test');
      assert.match(events[1].region,/^美国/);
      assert.equal(events[0].region,'已有记录');
    `],{encoding:'utf8',env:{...process.env,LUCKYSTAR_DATA_DIR:dir,LUCKYSTAR_GEO_URL:'https://example.invalid/{ip}'}});
    assert.equal(probe.status,0,probe.stderr);
  }
});

test('JSON 迁移、重启、从独立备份恢复，异常旧库停止导入',t=>{
  const dir=mkdtempSync(join(tmpdir(),'temple-migration-'));
  t.after(()=>rmSync(dir,{force:true,recursive:true}));
  const legacy=join(dir,'db.json');
  const original=JSON.stringify({users:[{id:'demo',username:'test'}],ledger:[{userId:'demo',delta:83}],bags:[],visits:[{path:'/?activate=example'}]});
  const probe=(root)=>spawnSync(process.execPath,['--input-type=module','-e',
    "import {adminGrants} from './server/store.mjs';console.log(adminGrants().users[0].balance)"],
    {encoding:'utf8',env:{...process.env,LUCKYSTAR_DATA_DIR:root}});
  writeFileSync(legacy,'{');
  assert.notEqual(probe(dir).status,0);
  assert.equal(readFileSync(legacy,'utf8'),'{');
  writeFileSync(legacy,original);
  assert.equal(probe(dir).stdout.trim(),'83');
  assert.equal(readFileSync(legacy,'utf8'),original);
  assert.equal(probe(dir).stdout.trim(),'83');
  const backup=join(dir,readdirSync(dir).find(n=>n.startsWith('backup-')));
  const dest=join(dir,'restored');
  const recover=()=>spawnSync(process.execPath,['scripts/restore.mjs',backup,dest]);
  assert.equal(recover().status,0);
  assert.equal(probe(dest).stdout.trim(),'83');
  assert.notEqual(recover().status,0);
});
