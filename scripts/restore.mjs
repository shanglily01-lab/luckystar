// Prepare a validated standalone database in a NEW directory, never overwrite a running store.
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';

const [source,output]=process.argv.slice(2);
if(!source||!output||!existsSync(source)||existsSync(output)) throw Error('请指定现有备份文件以及尚不存在的新目录');
const sql=new DatabaseSync(resolve(source),{readOnly:true});
try{
  if(sql.prepare('PRAGMA integrity_check').get().integrity_check!=='ok'||
    sql.prepare('PRAGMA user_version').get().user_version!==1||
    !sql.prepare("SELECT 1 FROM records WHERE section='settings'").get()) throw Error('备份校验未通过');
  mkdirSync(output,{recursive:true});
  sql.prepare('VACUUM INTO ?').run(join(resolve(output),'temple.sqlite'));
  console.log('备份已校验并恢复至',resolve(output));
}finally{sql.close()}
