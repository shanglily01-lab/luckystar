import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, rmSync, readFileSync, writeFileSync, readdirSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {spawnSync} from 'node:child_process';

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
