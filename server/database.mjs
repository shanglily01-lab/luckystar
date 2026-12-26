import { DatabaseSync } from 'node:sqlite';
import { existsSync, mkdirSync, readFileSync, readdirSync, unlinkSync, renameSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const directory = process.env.LUCKYSTAR_DATA_DIR || fileURLToPath(new URL('./data',import.meta.url));
mkdirSync(directory,{recursive:true});
const path = join(directory,'temple.sqlite');
const legacy = join(directory,'db.json');
const fresh = !existsSync(path);
const original = fresh && existsSync(legacy) ? JSON.parse(readFileSync(legacy,'utf8')) : undefined;
if (original !== undefined && !['users','ledger','bags'].every(k=>Array.isArray(original?.[k]))) {
  throw Error('旧库格式异常，已停止迁移。');
}
const sql = new DatabaseSync(path);
if (sql.prepare('PRAGMA quick_check').get().quick_check !== 'ok') throw Error('数据库校验失败');
sql.exec('PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA busy_timeout=3000;');
if (fresh) sql.exec('CREATE TABLE records(section TEXT, ordinal INTEGER, body TEXT NOT NULL CHECK(json_valid(body)), PRIMARY KEY(section,ordinal)) WITHOUT ROWID');
else if(sql.prepare('PRAGMA user_version').get().user_version!==1) throw Error('数据库版本不符，请检查备份');
const write=sql.prepare('INSERT OR REPLACE INTO records VALUES(?,?,?)');
const trim=sql.prepare('DELETE FROM records WHERE section=? AND ordinal>=?');
const version=()=>sql.prepare('PRAGMA data_version').get().data_version;
const initial=version();
let saved=new Map();
export function restore(empty) {
  const data=empty();
  for(const [key,values] of saved) data[key]=Array.isArray(data[key]) ? values.map(v=>JSON.parse(v)) : JSON.parse(values[0]);
  return data;
}
export function commit(data,keys=Object.keys(data)) {
  const next = new Map(saved);
  sql.exec('BEGIN IMMEDIATE');
  try {
    if(version()!==initial) throw Error('其他进程已写入，请重启服务');
    for (const key of keys) {
      const old=saved.get(key) || [];
      const rows=Array.isArray(data[key]) ? data[key] : [data[key]];
      const values=rows.map((row,i)=>{
        const json=JSON.stringify(row);
        if(json!==old[i]) write.run(key,i,json);
        return json;
      });
      if(old.length>rows.length) trim.run(key,rows.length);
      next.set(key,values);
    }
    if(fresh && !saved.size) sql.exec('PRAGMA user_version=1');
    sql.exec('COMMIT');
    saved=next;
  } catch(error) {
    sql.exec('ROLLBACK');
    throw error;
  }
}
export function initialize(empty){
  if(fresh){
    const data={...empty(),...original};
    for(const [key,value] of Object.entries(empty())){
      if(Array.isArray(value)&&!Array.isArray(data[key])) throw Error('旧库数据异常 '+key);
    }
    for(const visit of data.visits) visit.path=String(visit.path||'/').split(/[?#]/)[0];
    commit(data);
  }else{
    for(const {section,ordinal,body} of sql.prepare('SELECT * FROM records ORDER BY section,ordinal').iterate()){
      const rows=saved.get(section)||[];
      if(ordinal!==rows.length) throw Error('数据库记录缺失');
      rows.push(body);
      saved.set(section,rows);
    }
  }
  return restore(empty);
}
export function backups(){
  return readdirSync(directory).filter(n=>/^backup-[0-9-]+\.sqlite$/.test(n)).sort().reverse();
}
export function backup(manual=false){
  const name='backup-'+new Date().toISOString().slice(0,10)+(manual?'-'+Date.now():'')+'.sqlite';
  if(existsSync(join(directory,name))) return name;
  const temp=join(directory,name+'.'+process.pid+'.tmp');
  sql.prepare('VACUUM INTO ?').run(temp);
  renameSync(temp,join(directory,name));
  for(const old of backups().filter(n=>n.length===24).slice(7)) unlinkSync(join(directory,old));
  return name;
}

export function closeDatabase(){sql.close()}
