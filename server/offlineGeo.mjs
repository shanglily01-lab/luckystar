import {createReadStream, openSync, readSync, closeSync, fstatSync} from 'node:fs';
import {createGunzip} from 'node:zlib';
import {Reader} from 'mmdb-lib';

let reader;
export function offlineReady() { return !!reader; }

export async function loadOfflineGeo() {
  if (reader) return;
  const file = import.meta.resolve('dbip-city-lite/dbip-city-lite.mmdb.gz');
  // Gzip ISIZE allows streaming into a single MMDB buffer on small servers.
  const fd = openSync(new URL(file), 'r');
  const footer = Buffer.alloc(4);
  try {
    readSync(fd, footer, 0, 4, fstatSync(fd).size - 4);
  } finally { closeSync(fd); }
  const size = footer.readUInt32LE();
  if (!size || size > 256 * 1024 * 1024) throw Error('属地库大小异常');
  const data = Buffer.allocUnsafe(size);
  let offset = 0;
  const input = createReadStream(new URL(file));
  const unzip = createGunzip({chunkSize: 131072});
  input.on('error', error => unzip.destroy(error));
  try {
    for await (const block of input.pipe(unzip)) {
      if (offset + block.length > size) throw Error('属地库长度异常');
      offset += block.copy(data, offset);
    }
  } finally { input.destroy(); }
  if (offset !== size) throw Error('属地库不完整');
  const db = new Reader(data);
  if (db.metadata.databaseType !== 'DBIP-City-Lite') throw Error('属地库格式错误');
  reader = db;
}

export function offlineRegion(ip) {
  const row = reader?.get(ip);
  const name = item => item?.names?.['zh-CN'] || item?.names?.en;
  const parts = [name(row?.country), name(row?.subdivisions?.[0]), name(row?.city)];
  return [...new Set(parts.filter(Boolean))].join(' ').slice(0,120) || '未知区域';
}
