import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadEnv, saveAdminPassword, publicOrigin, sendActivation } from './mail.mjs';
import {
  backfillRegions, towerView, towerAction, towerReport, manageTower,
  archive,coinLog,hallEvent,operations,changeSetting,
  activate,
  addTraffic,
  adminCheckins,
  adminGrants, adminAccounts, adminAccount, recordActivity,
  grantCoins, myFeedback, submitFeedback, adminFeedback, reviewFeedback,
  adminExchanges,
  adminLogin,
  adminLogout,
  adminOverview,
  adminUser,
  adminVisits,
  checkin,
  httpError,
  login,
  logout,
  noteVisitBytes,
  prepareAdmin,
  recordVisit,
  entranceDisplay,
  register,
  resendActivation,
  sessionUser,
  snapshot,
  consumeTemple,
  exchangeTemple,
  unlock,
  verifyCode,
} from './store.mjs';
import { clientAddress } from './visits.mjs';

import {loadOfflineGeo} from './offlineGeo.mjs';

loadEnv();
try {
  await loadOfflineGeo();
} catch (error) {
  console.error('离线属地库加载失败',error.message);
}
const filled = backfillRegions();
if (filled) console.log('已补全历史属地记录',filled);
prepareAdmin(saveAdminPassword);

const dist = join(fileURLToPath(new URL('.', import.meta.url)), '..', 'dist');
const host = process.env.LUCKYSTAR_HOST || '127.0.0.1';
const port = Number(process.env.LUCKYSTAR_PORT || process.env.LUCKYSTAR_API_PORT || 8787);

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.webp': 'image/webp',
  '.glb': 'model/gltf-binary',
  '.mp4': 'video/mp4',
  '.woff2': 'font/woff2',
};

function safeFile(pathname) {
  let rel = pathname;
  if (rel === '/' || rel.endsWith('/')) rel += 'index.html';
  rel = normalize(decodeURIComponent(rel)).replace(/^[/\\]+/, '');
  if (!rel || rel.split(/[/\\]/).includes('..')) return null;
  const full = join(dist, rel);
  const root = dist.endsWith(sep) ? dist : dist + sep;
  if (full !== dist && !full.startsWith(root)) return null;
  return full;
}

function serveStatic(req, res, pathname) {
  if (!existsSync(dist)) return false;
  const requested = safeFile(pathname);
  const exists = requested && existsSync(requested) && statSync(requested).isFile();
  // Only navigation routes may fall back to HTML. Stale chunks must fail as assets.
  if (!exists && (pathname.startsWith('/assets/') || extname(pathname))) {
    res.writeHead(404, { 'Cache-Control': 'no-store', 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not found');
    return true;
  }
  const file = exists ? requested : join(dist, 'index.html');
  if (!existsSync(file)) return false;
  const ext = extname(file);
  const canCompress = ['.js', '.css', '.html'].includes(ext) && existsSync(file + '.gz');
  const gzip = canCompress && (req.headers['accept-encoding'] || '').split(',').some(value => {
    const [encoding, quality] = value.trim().toLowerCase().split(/\s*;\s*q=/);
    return encoding === 'gzip' && (quality === undefined || Number(quality) > 0);
  });
  const path = gzip ? file + '.gz' : file;
  const { size, mtimeMs } = statSync(path);
  const tag = 'W/"' + size + '-' + Math.trunc(mtimeMs) + '"';
  const hashed = file.startsWith(join(dist, 'assets') + sep);
  res.setHeader('Cache-Control', ext === '.html' ? 'no-cache'
    : hashed ? 'public, max-age=31536000, immutable' : 'public, max-age=3600');
  res.setHeader('ETag', tag);
  if (canCompress) res.setHeader('Vary', 'Accept-Encoding');
  if (req.headers['if-none-match'] === tag) {
    res.writeHead(304);
    res.end();
    return true;
  }
  // Safari probes inline video with a short byte range before playback.
  if (ext === '.mp4') {
    res.setHeader('Accept-Ranges', 'bytes');
    const range = /^bytes=([0-9]+)-([0-9]*)$/.exec(req.headers.range || '');
    if (range) {
      const start = Number(range[1]);
      const end = range[2] ? Math.min(size - 1, Number(range[2])) : size - 1;
      if (start > end) {
        res.writeHead(416, { 'Content-Range': 'bytes */' + size });
        res.end();
        return true;
      }
      res.writeHead(206, {
        'Content-Type': TYPES[ext],
        'Content-Length': end - start + 1,
        'Content-Range': 'bytes ' + start + '-' + end + '/' + size,
      });
      createReadStream(path, { start, end }).pipe(res);
      addTraffic({ bytesIn: 0, bytesOut: end - start + 1 }).catch(() => {});
      return true;
    }
  }
  if (gzip) res.setHeader('Content-Encoding', 'gzip');
  res.writeHead(200, {
    'Content-Type': TYPES[ext] || 'application/octet-stream',
    'Content-Length': size,
  });
  createReadStream(path).pipe(res);
  addTraffic({ bytesIn: 0, bytesOut: size }).catch(() => {});
  return true;
}

function readCookie(req, name) {
  const raw = req.headers.cookie || '';
  for (const part of raw.split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key === name) return decodeURIComponent(rest.join('='));
  }
  return '';
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > (req.url==='/api/archive'?2_000_000:100_000)) {
        reject(httpError(413, '请求过大'));
        req.destroy();
      } else {
        chunks.push(chunk);
      }
    });
    req.on('end', () => {
      if (!chunks.length) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(httpError(400, '请求格式不对'));
      }
    });
    req.on('error', reject);
  });
}

function send(res, status, data, cookie) {
  const body = JSON.stringify(data);
  const bytesOut = Buffer.byteLength(body);
  const headers = {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': bytesOut,
  };
  if (cookie) headers['Set-Cookie'] = cookie;
  res.writeHead(status, headers);
  res.end(body);
  addTraffic({ bytesIn: res.reqBytesIn || 0, bytesOut }).catch(() => {});
}

function sessionCookie(token, maxAge) {
  return `ls_session=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAge}`;
}

function adminCookie(token, maxAge) {
  return `ls_admin_v2=${token}; HttpOnly; SameSite=Strict; Path=/api/admin; Max-Age=${maxAge}`;
}

async function deliverActivation(result) {
  if (!result.token) {
    return { pending: true, email: result.email, mailed: true };
  }
  const link = `${publicOrigin()}/?activate=${result.token}`;
  let mailed = false;
  let mailError = '';
  try {
    mailed = await sendActivation({ to: result.email, username: result.username, link, code: result.code });
  } catch (error) {
    mailError = '验证码没有发出去，请稍后再发';
    console.error(error);
  }
  const payload = { pending: true, email: result.email, mailed };
  if (!mailed) {
    payload.activatePath = `/?activate=${result.token}`;
    payload.code = result.code;
  }
  if (mailError) payload.mailError = mailError;
  return payload;
}

const metrics={requests:0,errors:0,totalMs:0};
const server = createServer(async (req, res) => {
  const url = new URL(req.url || '/', 'http://127.0.0.1');
  const bytesIn = Number(req.headers['content-length'] || 0);
  res.reqBytesIn = bytesIn;
  if(url.pathname.startsWith('/api/')){
    const start=performance.now();
    res.on('finish',()=>{ metrics.requests++; metrics.totalMs+=performance.now()-start; if(res.statusCode>=500) metrics.errors++; });
    res.setHeader('Cache-Control','no-store');
    if(req.method==='POST' && req.headers['sec-fetch-site']==='cross-site') return send(res,403,{error:'请从本站操作'});
  }
  try {
    const token = readCookie(req, 'ls_session');
    const adminRoute = url.pathname.startsWith('/api/admin/');
    const user = adminRoute ? null : sessionUser(token);
    const admin = adminRoute ? adminUser(readCookie(req, 'ls_admin_v2')) : null;

    if (url.pathname === '/api/tower') {
      if (req.method === 'GET') return send(res,200,towerView(user));
      if (!user) throw httpError(401,'请先登录');
      if (req.method !== 'POST' || !req.headers['content-type']?.startsWith('application/json')) throw httpError(400,'请求无效');
      return send(res,200,await towerAction(user,await readBody(req)));
    }
    if(['/api/archive','/api/ledger','/api/hall','/api/feedback'].includes(url.pathname)){
      if(!user) throw httpError(401,'请先登录');
      if(req.method==='GET' && url.pathname==='/api/feedback') return send(res,200,myFeedback(user));
      if(req.method==='GET' && url.pathname==='/api/ledger') return send(res,200,coinLog(user));
      if(req.method==='GET' && url.pathname==='/api/archive') return send(res,200,archive(user));
      if(req.method!=='POST'||!req.headers['content-type']?.startsWith('application/json')) throw httpError(400,'请求无效');
      const body=await readBody(req);
      if(body.userId!==user.id) throw httpError(409,'账号已切换，请刷新');
      if(url.pathname==='/api/feedback') return send(res,200,await submitFeedback(user,body));
      if(url.pathname==='/api/archive') return send(res,200,await archive(user,body));
      const event=await hallEvent(user,body);
      recordActivity(user.id,body.action,clientAddress(req),body.hall);
      return send(res,200,event);
    }
    if (req.method === 'GET' && url.pathname === '/api/me') {
      send(res, 200, snapshot(user));
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/visit') {
      const body = await readBody(req);
      const visit = await recordVisit({
        ...clientAddress(req),
        receipt: body.receipt,
        path: body.path || url.searchParams.get('path') || '/',
        user,
        bytesIn,
        bytesOut: 0,
        ua: req.headers['user-agent'] || '',
      });
      const payload = { ok: true, receipt: visit.id, region: visit.region, entranceCount: entranceDisplay(visit.day) };
      await noteVisitBytes(visit.id, Buffer.byteLength(JSON.stringify(payload)));
      send(res, 200, payload);
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/admin/login') {
      const body = await readBody(req);
      const result = await adminLogin(body);
      send(res, 200, { admin: result.admin }, adminCookie(result.token, 12 * 3600));
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/admin/logout') {
      await adminLogout(readCookie(req, 'ls_admin_v2'));
      send(res, 200, { admin: null }, adminCookie('', 0));
      return;
    }

    if (url.pathname.startsWith('/api/admin/')) {
      if (!admin) {
        send(res, 401, { error: '请先登录后台' });
        return;
      }
      const day = url.searchParams.get('day') || '';
      if (url.pathname === '/api/admin/tower') {
        if (req.method === 'GET') return send(res,200,towerReport());
        if (req.method !== 'POST' || !req.headers['content-type']?.startsWith('application/json')) throw httpError(400,'请求无效');
        const body=await readBody(req);
        return send(res,200,await manageTower(readCookie(req,'ls_admin_v2'),body));
      }
      if (req.method === 'GET' && url.pathname === '/api/admin/users') {
        const params=Object.fromEntries(url.searchParams);
        return send(res,200,params.id ? adminAccount(params.id) : adminAccounts(params));
      }
      if(url.pathname==='/api/admin/feedback'){
        if(req.method==='GET') return send(res,200,adminFeedback());
        if(req.method!=='POST'||req.headers['content-type']?.split(';')[0].trim()!=='application/json'||req.headers['sec-fetch-site']==='cross-site') throw httpError(400,'请求无效');
        return send(res,200,await reviewFeedback(readCookie(req,'ls_admin_v2'),await readBody(req)));
      }
      if(url.pathname==='/api/admin/operations'){
        if(req.method==='POST'&&req.headers['content-type']?.startsWith('application/json')) return send(res,200,await changeSetting(admin,await readBody(req)));
        if(req.method==='GET') return send(res,200,{...operations(day),metrics});
      }
      if (req.method === 'GET' && url.pathname === '/api/admin/me') {
        send(res, 200, { admin });
        return;
      }
      if (url.pathname === '/api/admin/grants' && req.method === 'GET') {
        send(res, 200, adminGrants(day));
        return;
      }
      if (url.pathname === '/api/admin/grants' && req.method === 'POST') {
        if (req.headers['content-type']?.split(';')[0].trim() !== 'application/json' || req.headers['sec-fetch-site'] === 'cross-site') {
          send(res, 403, { error: '请从后台提交发放申请。' });
          return;
        }
        const body = await readBody(req);
        send(res, 200, await grantCoins(readCookie(req, 'ls_admin_v2'), body));
        return;
      }
      if (req.method === 'GET' && url.pathname === '/api/admin/overview') {
        send(res, 200, adminOverview(day));
        return;
      }
      if (req.method === 'GET' && url.pathname === '/api/admin/visits') {
        send(res, 200, adminVisits(day));
        return;
      }
      if (req.method === 'GET' && url.pathname === '/api/admin/checkins') {
        send(res, 200, adminCheckins(day));
        return;
      }
      if (req.method === 'GET' && url.pathname === '/api/admin/exchanges') {
        send(res, 200, adminExchanges(day));
        return;
      }
    }

    if (req.method === 'POST' && url.pathname === '/api/auth/register') {
      const body = await readBody(req);
      send(res, 200, await deliverActivation(await register(body)));
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/auth/resend') {
      const body = await readBody(req);
      send(res, 200, await deliverActivation(await resendActivation(body)));
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/auth/verify') {
      const body = await readBody(req);
      const result = await verifyCode(body);
      recordActivity(result.snapshot.user.id,'activate',clientAddress(req));
      send(res, 200, result.snapshot, sessionCookie(result.token, 14 * 24 * 3600));
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/auth/activate') {
      const body = await readBody(req);
      const result = await activate(body.token);
      recordActivity(result.snapshot.user.id,'activate',clientAddress(req));
      send(res, 200, result.snapshot, sessionCookie(result.token, 14 * 24 * 3600));
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/auth/login') {
      const body = await readBody(req);
      const result = await login(body);
      recordActivity(result.snapshot.user.id,'login',clientAddress(req));
      send(res, 200, result.snapshot, sessionCookie(result.token, 14 * 24 * 3600));
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/auth/logout') {
      await logout(token);
      send(res, 200, snapshot(null), sessionCookie('', 0));
      return;
    }

    const needsUser = req.method === 'POST' && ['/api/checkin', '/api/unlock', '/api/temple/exchange', '/api/temple/consume'].includes(url.pathname);
    if (!user && needsUser) {
      send(res, 401, { error: '请先登录' });
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/checkin') {
      send(res, 200, await checkin(user));
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/unlock') {
      const body = await readBody(req);
      send(res, 200, await unlock(user, String(body.feature || '')));
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/temple/exchange') {
      const body = await readBody(req);
      if(body.userId&&body.userId!==user.id) throw httpError(409,'账号已切换，请刷新');
      send(res,200,await exchangeTemple(user,String(body.goodsId||''),body.quantity,body.requestId,body.price));
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/temple/consume') {
      const body = await readBody(req);
      if(body.userId&&body.userId!==user.id) throw httpError(409,'账号已切换，请刷新');
      send(res,200,await consumeTemple(user,String(body.goodsId||''),String(body.hall||''),body.requestId));
      return;
    }

    if (req.method === 'GET' && !url.pathname.startsWith('/api') && serveStatic(req, res, url.pathname)) return;

    send(res, 404, { error: '没有这个接口' });
  } catch (error) {
    const status = error.status || 500;
    if(status>=500) console.error(error);
    send(res,status,{error:status>=500?'服务暂时不可用':error.message});
  }
});

server.listen(port, host, () => {
  console.log(`栖云寺 http://${host}:${port}`);
});
