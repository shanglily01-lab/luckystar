import { createHash, randomBytes, randomInt, scryptSync, timingSafeEqual } from 'node:crypto';
import {initialize,commit,restore,backup,backups,logActivity,fillActivityRegions,finishActivityRegion,activityFor,activitySummary} from './database.mjs';
import { FEEDBACK_REWARD, COSTS, FEATURE_LABEL, REWARDS, TEMPLE_GOODS, WELCOME_GOODS, todayKey } from './economy.mjs';
import {offlineRegion,offlineReady} from './offlineGeo.mjs';
import { geoEnabled, lookupRegion, privateRegion, normalizeIp, remoteGeoEnabled } from './visits.mjs';

const VISIT_KEEP_DAYS = 90;

function empty() {
  return {
    towerPeople: [], towerTickets: [], towerShrines: [], towerLog: [], towerCoins: {},
    users: [], archives: [], events: [], audit: [], settings:{prices:{},rewards:{},announcement:''},
    sessions: [],
    ledger: [],
    feedback: [],
    unlocks: [],
    orders: [],
    usedActivations: [],
    bags: [],
    itemUses: [],
    visits: [],
    traffic: [],
    geoCache: {},
    admin: null,
    adminSessions: [],
  };
}

let db = initialize(empty);
backup();
setInterval(()=>{try{ backup(); }catch(err){console.error('备份失败',err)}},3600000).unref();
const persist=()=>commit(db);
// Keep volatile traffic, visit reports and private archives out of ordinary account transactions.
const accountKeys=['users','sessions','ledger','unlocks','orders','usedActivations','bags','itemUses','admin','adminSessions'];
function mutate(fn,keys=accountKeys) {
  try {
    const result=fn();
    commit(db,keys);
    return Promise.resolve(result);
  } catch(error) {
    const traffic=db.traffic;
    db=restore(empty);
    db.traffic=traffic;
    return Promise.reject(error);
  }
}

function id(prefix) {
  return `${prefix}_${randomBytes(8).toString('hex')}`;
}

function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(password, salt, 32).toString('hex');
  return { salt, hash };
}

function samePassword(password, user) {
  const next = scryptSync(password, user.salt, 32);
  const prev = Buffer.from(user.hash, 'hex');
  return next.length === prev.length && timingSafeEqual(next, prev);
}

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function makeInviteCode() {
  for (let attempt = 0; attempt < 30; attempt += 1) {
    const bytes = randomBytes(6);
    let code = '';
    for (let index = 0; index < 6; index += 1) code += CODE_ALPHABET[bytes[index] % CODE_ALPHABET.length];
    if (!db.users.some((user) => user.inviteCode === code)) return code;
  }
  throw httpError(500, '邀请码暂时发不出来，请再试一次');
}

export function httpError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function balanceOf(userId) {
  return db.ledger.filter((entry) => entry.userId === userId).reduce((sum, entry) => sum + entry.delta, 0);
}

function publicUser(user) {
  return {
    id: user.id,
    username: user.username,
    email: user.email || '',
    inviteCode: user.inviteCode,
    createdAt: user.createdAt,
  };
}

function isActive(user) {
  return !user.email || Boolean(user.verifiedAt);
}

function hashToken(token) {
  return createHash('sha256').update(token).digest('hex');
}

function sameHex(left, right) {
  const a = Buffer.from(left, 'hex');
  const b = Buffer.from(right, 'hex');
  return a.length === b.length && timingSafeEqual(a, b);
}

function addCoin(userId, delta, reason, day = todayKey(), extra = {}) {
  db.ledger.push({
    id: id('c'),
    userId,
    delta,
    reason,
    day,
    at: new Date().toISOString(),
    ...extra,
  });
}

function usernameOf(userId) {
  return db.users.find((user) => user.id === userId)?.username || '未登录';
}

function pruneOld(day) {
  const cutoff = new Date(`${day}T00:00:00+08:00`);
  cutoff.setTime(cutoff.getTime() - VISIT_KEEP_DAYS * 24 * 3600 * 1000);
  const keep = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Shanghai' }).format(cutoff);
  db.visits = db.visits.filter((item) => item.day >= keep);
  db.traffic = db.traffic.filter((item) => item.day >= keep);
}

function adminName() {
  return process.env.LUCKYSTAR_ADMIN_USER?.trim() || db.admin?.username || 'admin';
}

function reservedName(name) {
  const normalized = name.normalize('NFKC').trim().toLowerCase();
  return normalized === 'admin' || normalized === adminName().normalize('NFKC').toLowerCase();
}

export function prepareAdmin(savePassword) {
  const username = adminName();
  // Recognize the retired default only for migration. Never use it to sign in.
  const retired = 'qiyun-admin';
  const configured = process.env.LUCKYSTAR_ADMIN_PASSWORD;
  let credentials = db.admin;
  if (configured && configured !== retired) {
    if (!credentials || !samePassword(configured, credentials)) credentials = hashPassword(configured);
  } else if (!credentials || samePassword(retired, credentials)) {
    const generated = randomBytes(24).toString('base64url');
    savePassword(generated);
    process.env.LUCKYSTAR_ADMIN_PASSWORD = generated;
    credentials = hashPassword(generated);
  }
  if (credentials !== db.admin || db.admin.username !== username) {
    db.admin = { username, salt: credentials.salt, hash: credentials.hash };
    db.adminSessions = [];
    persist();
  }
}

export function sessionUser(token) {
  if (!token) return null;
  const now = Date.now();
  const session = db.sessions.find((item) => item.token === token && item.expiresAt > now);
  if (!session) return null;
  const user = db.users.find(item => item.id === session.userId);
  return user && !reservedName(user.username) ? user : null;
}

export function snapshot(user) {
  const uses = user ? db.itemUses.filter(item => item.userId === user.id) : [];
  const day = todayKey();
  return {
    user: user ? publicUser(user) : null,
    balance: user ? balanceOf(user.id) : 0,
    checkedInToday: user
      ? db.ledger.some((entry) => entry.userId === user.id && entry.kind === 'checkin' && entry.day === day)
      : false,
    invited: user
      ? db.users
          .filter((item) => item.invitedBy === user.id && isActive(item))
          .map((item) => ({ username: item.username, at: item.verifiedAt || item.createdAt, reward:db.ledger.find(e=>e.userId===user.id&&e.reason===`邀请 ${item.username} 注册`)?.delta }))
      : [],
    unlocks: user
      ? db.unlocks.filter((item) => item.userId === user.id && item.day === day).map((item) => item.feature)
      : [],
    costs: COSTS,
    rewards: rewards(), announcement:db.settings.calendar?.[day]||db.settings.announcement,
    ledger: user
      ? db.ledger
          .filter((entry) => entry.userId === user.id)
          .slice(-200)
          .reverse()
          .map((entry) => ({ delta: entry.delta, reason: entry.reason, at: entry.at }))
      : [],
    itemUses: uses.slice(-40).reverse(),
    figures: uses.filter(item => item.kind === 'figure').map(item => item.goodsId),
    lights: [...new Map(uses.filter(item => item.until && Date.parse(item.until) > Date.now()).map(item => [item.hall, item])).values()],
    bag: catalog().map((goods) => ({
      ...goods,
      count: user ? db.bags.find((item) => item.userId === user.id && item.goodsId === goods.id)?.count || 0 : 0,
    })),
  };
}

function validEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 120;
}

function issueActivation(user) {
  const token = randomBytes(24).toString('hex');
  const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
  user.activationHash = hashToken(token);
  user.activationExpires = Date.now() + 24 * 3600 * 1000;
  user.codeSalt = randomBytes(8).toString('hex');
  user.codeHash = hashToken(`${user.codeSalt}:${code}`);
  user.codeAttempts = 0;
  return { token, code };
}

function grantWelcome(user) {
  if (user.welcomeGranted) return;
  addCoin(user.id, rewards().register, '注册赠送');
  for (const [goodsId, count] of Object.entries(WELCOME_GOODS)) {
    db.bags.push({ userId: user.id, goodsId, count });
  }
  if (user.invitedBy) {
    const inviter = db.users.find((item) => item.id === user.invitedBy);
    if (inviter) addCoin(inviter.id, rewards().inviter, `邀请 ${user.username} 注册`);
  }
  user.welcomeGranted = true;
}

export function register({ username, password, email, inviteCode }) {
  return mutate(() => {
    const name = String(username ?? '').trim();
    const secret = String(password ?? '');
    const mail = String(email ?? '').trim().toLowerCase();
    const code = String(inviteCode ?? '').trim().toUpperCase();
    if (!name) throw httpError(400, '请填写用户名');
    if (reservedName(name)) throw httpError(400, '该用户名不可用，请换一个名字');
    if (!validEmail(mail)) throw httpError(400, '请填写有效邮箱');
    if (secret.length > 64) throw httpError(400, '密码不能超过 64 位');
    if (db.users.some((user) => user.username.toLowerCase() === name.toLowerCase())) {
      throw httpError(409, '这个名字已经有人用了');
    }
    const existing = db.users.find((user) => user.email === mail);
    if (existing && !existing.verifiedAt) throw httpError(409, '这个邮箱还在等激活。请到登录页重发激活信');
    if (existing) throw httpError(409, '这个邮箱已经注册');
    let inviter = null;
    if (code) {
      inviter = db.users.find((user) => user.inviteCode === code) ?? null;
      if (!inviter) throw httpError(400, '邀请码不存在');
      if (!isActive(inviter)) throw httpError(400, '邀请人还没激活账号');
    }
    const passwordRecord = hashPassword(secret);
    const user = {
      id: id('u'),
      username: name,
      email: mail,
      salt: passwordRecord.salt,
      hash: passwordRecord.hash,
      inviteCode: makeInviteCode(),
      invitedBy: inviter?.id ?? null,
      createdAt: new Date().toISOString(),
      verifiedAt: null,
      welcomeGranted: false,
    };
    const issued = issueActivation(user);
    db.users.push(user);
    return { email: mail, username: name, token: issued.token, code: issued.code };
  });
}

export function resendActivation({ email }) {
  return mutate(() => {
    const mail = String(email ?? '').trim().toLowerCase();
    if (!validEmail(mail)) throw httpError(400, '请填写有效邮箱');
    const user = db.users.find((item) => item.email === mail && !item.verifiedAt);
    if (!user) return { email: mail, username: '', token: '', code: '' };
    const issued = issueActivation(user);
    return { email: mail, username: user.username, token: issued.token, code: issued.code };
  });
}

export function activate(rawToken) {
  return mutate(() => {
    const token = String(rawToken ?? '').trim();
    if (!/^[a-f0-9]{48}$/.test(token)) throw httpError(400, '激活链接无效或已过期');
    const digest = hashToken(token);
    const user = db.users.find((item) => item.activationHash && sameHex(item.activationHash, digest));
    if (user) {
      if (!user.activationExpires || user.activationExpires < Date.now()) {
        throw httpError(400, '激活链接无效或已过期');
      }
      user.verifiedAt = new Date().toISOString();
      user.activationHash = '';
      user.activationExpires = 0;
      grantWelcome(user);
      db.usedActivations.push({ hash: digest, userId: user.id, at: new Date().toISOString() });
      db.usedActivations = db.usedActivations.slice(-200);
      const sessionToken = openSession(user.id);
      return { token: sessionToken, snapshot: snapshot(user) };
    }
    const used = db.usedActivations.find(
      (item) => sameHex(item.hash, digest) && Date.now() - Date.parse(item.at) < 10 * 60 * 1000,
    );
    if (!used) throw httpError(400, '激活链接无效或已过期');
    const again = db.users.find((item) => item.id === used.userId);
    if (!again) throw httpError(400, '激活链接无效或已过期');
    const sessionToken = openSession(again.id);
    return { token: sessionToken, snapshot: snapshot(again) };
  });
}

export function verifyCode({ email, code }) {
  return mutate(() => {
    const mail = String(email ?? '').trim().toLowerCase();
    const digits = String(code ?? '').replace(/\s/g, '');
    if (!/^\d{6}$/.test(digits)) throw httpError(400, '请输入 6 位验证码');
    const user = db.users.find((item) => item.email === mail && !item.verifiedAt);
    if (!user || !user.codeHash || !user.codeSalt || !user.activationExpires || user.activationExpires < Date.now()) {
      throw httpError(400, '验证码不对或已过期');
    }
    if ((user.codeAttempts || 0) >= 8) throw httpError(429, '试得太多，请重新获取验证码');
    const digest = hashToken(`${user.codeSalt}:${digits}`);
    if (!sameHex(user.codeHash, digest)) {
      user.codeAttempts = (user.codeAttempts || 0) + 1;
      persist();
      throw httpError(400, '验证码不对');
    }
    user.verifiedAt = new Date().toISOString();
    user.activationHash = '';
    user.activationExpires = 0;
    user.codeHash = '';
    user.codeSalt = '';
    user.codeAttempts = 0;
    grantWelcome(user);
    const sessionToken = openSession(user.id);
    return { token: sessionToken, snapshot: snapshot(user) };
  });
}

export function login({ username, password }) {
  return mutate(() => {
    const name = String(username ?? '').trim();
    const secret = String(password ?? '');
    if (reservedName(name)) throw httpError(401, '账号或密码不对');
    const user = db.users.find((item) => item.username.toLowerCase() === name.toLowerCase());
    if (!user || !samePassword(secret, user)) throw httpError(401, '账号或密码不对');
    if (user.email && !user.verifiedAt) throw httpError(403, '这个账号还没激活，请先填写邮箱里的验证码');
    const token = openSession(user.id);
    return { token, snapshot: snapshot(user) };
  });
}

function openSession(userId) {
  const user = db.users.find(item => item.id === userId);
  if (!user || reservedName(user.username)) throw httpError(403, '该账号无法登录');
  const token = randomBytes(24).toString('hex');
  db.sessions.push({
    token,
    userId,
    expiresAt: Date.now() + 14 * 24 * 3600 * 1000,
  });
  db.sessions = db.sessions.filter((item) => item.expiresAt > Date.now()).slice(-500);
  return token;
}

export function logout(token) {
  return mutate(() => {
    db.sessions = db.sessions.filter((item) => item.token !== token);
  });
}

export function checkin(user) {
  return mutate(() => {
    const day = todayKey();
    if (db.ledger.some((entry) => entry.userId === user.id && entry.kind === 'checkin' && entry.day === day)) {
      throw httpError(400, '今天已经签过了');
    }
    db.ledger.push({
      id: id('c'),
      userId: user.id,
      delta: rewards().checkin,
      reason: '每日签到',
      kind: 'checkin',
      day,
      at: new Date().toISOString(),
    });
    return snapshot(user);
  });
}

export function unlock(user, feature) {
  return mutate(() => {
    const cost = COSTS[feature];
    if (!cost) throw httpError(400, '没有这项排盘');
    const day = todayKey();
    const already = db.unlocks.some((item) => item.userId === user.id && item.feature === feature && item.day === day);
    if (already) return snapshot(user);
    if (balanceOf(user.id) < cost) throw httpError(402, '金币不够。可以签到，或邀请朋友');
    addCoin(user.id, -cost, `解锁${FEATURE_LABEL[feature] ?? feature}`);
    db.unlocks.push({ userId: user.id, feature, day });
    return snapshot(user);
  });
}

export function exchangeTemple(user, goodsId, quantity=1, requestId, expectedPrice) {
  return mutate(() => {
    const goods = catalog().find((item) => item.id === goodsId);
    if (!goods) throw httpError(400, '没有这件供品');
    if (goods.kind === 'premium') throw httpError(403, '请在延寿塔选择龛位和期限后使用金币供奉');
    if(!Number.isSafeInteger(quantity)||quantity<1||quantity>99||(goods.kind==='figure'&&quantity!==1)) throw httpError(400,'数量不正确');
    if(repeated(db.ledger,user,requestId,goodsId,quantity)) return snapshot(user);
    if(expectedPrice!==undefined && expectedPrice!==goods.coins) throw httpError(409,'价目已更新，请刷新后重新确认');
    if (goods.kind === 'figure' && (
      db.bags.some(item => item.userId === user.id && item.goodsId === goodsId && item.count > 0) ||
      db.itemUses.some(item => item.userId === user.id && item.goodsId === goodsId)
    )) throw httpError(409, '这尊佛像已在背包或佛龛中');
    if (balanceOf(user.id) < quantity*goods.coins) throw httpError(402, '金币不够。可以签到，或邀请朋友');
    addCoin(user.id, -quantity*goods.coins, `兑换${goods.name}`, todayKey(), {
      kind: 'exchange', quantity, requestId,
      goodsId: goods.id,
      goodsName: goods.name,
    });
    const row = db.bags.find((item) => item.userId === user.id && item.goodsId === goodsId);
    if (row) row.count += quantity;
    else db.bags.push({ userId: user.id, goodsId, count: quantity });
    return snapshot(user);
  });
}

export function consumeTemple(user, goodsId, hall, requestId) {
  return mutate(() => {
    const goods = catalog().find(item => item.id === goodsId);
    if (!goods) throw httpError(400, '没有这件供品');
    if (goods.kind === 'premium') throw httpError(403, '请在延寿塔内选择龛位使用供奉牌');
    if(repeated(db.itemUses,user,requestId,goodsId,1,hall)) return snapshot(user);
    if (!goods.places.includes(hall)) throw httpError(400, '这件道具不能在此处使用');
    const row = db.bags.find(item => item.userId === user.id && item.goodsId === goodsId);
    if (!row || row.count < 1) throw httpError(400, '背包里没有这件供品');
    const previous = db.itemUses.findLast(item => item.userId === user.id && item.goodsId === goodsId && item.hall === hall);
    if (goods.kind === 'figure' && previous) throw httpError(409, '佛龛已有这尊佛像');
    const use = { requestId, id: id('use'), userId: user.id, goodsId, kind: goods.kind, hall, at: new Date().toISOString() };
    if (goodsId === 'oil') {
      const start = Math.max(Date.now(), Date.parse(previous?.until) || 0);
      use.until = new Date(start + 7 * 86400000).toISOString();
    }
    row.count -= 1;
    db.itemUses.push(use);
    return snapshot(user);
  });
}

function trafficRow(day) {
  let row = db.traffic.find((item) => item.day === day);
  if (!row) {
    row = { day, bytesIn: 0, bytesOut: 0, hits: 0 };
    db.traffic.push(row);
  }
  return row;
}

let dirty=false;
export function flushTraffic(){
  if(!dirty) return;
  commit(db,['traffic']);
  dirty=false;
}
setInterval(()=>{try{flushTraffic()}catch(err){console.error(err)}},15000).unref();
process.once('exit',flushTraffic);
export async function addTraffic({bytesIn=0,bytesOut=0}={}){
  const row=trafficRow(todayKey());
  row.bytesIn+=Math.max(0,Number(bytesIn)||0);
  row.bytesOut+=Math.max(0,Number(bytesOut)||0);
  row.hits++;
  dirty=true;
}

const pendingRegions = new Set();
const missingRegion = new Set(['查询中','未知区域','未启用属地查询']);

// Run before serving requests. Never send historical addresses to a remote API.
export function backfillRegions() {
  if (!offlineReady()) return 0;
  const results = new Map();
  function resolve({ip,region}) {
    if (!ip || (region && !missingRegion.has(region))) return;
    const address = normalizeIp(ip);
    if (address === '0.0.0.0') return '未知区域';
    if (!results.has(address)) results.set(address,privateRegion(address) || offlineRegion(address));
    return results.get(address);
  }
  const activityCount = fillActivityRegions(resolve);
  let count = 0;
  for (const visit of db.visits) {
    const region = resolve(visit);
    if (region && visit.region !== region) {
      visit.region = region;
      count++;
    }
  }
  if (count) commit(db,['visits']);
  return count + activityCount;
}

function visitRegion(ip) {
  const local = privateRegion(ip);
  if (local) return local;
  if (!remoteGeoEnabled()) return offlineRegion(normalizeIp(ip));
  const cached = db.geoCache[ip];
  if (cached?.region && !missingRegion.has(cached.region) &&
      Date.now() - Date.parse(cached.at) < 7 * 86400000) return cached.region;
  return '查询中';
}

export function recordVisit({ ip, source = 'socket', receipt, path, user, bytesIn = 0, bytesOut = 0, ua = '' }) {
  return mutate(() => {
    const day = todayKey();
    const page = String(path || '/').split(/[?#]/)[0].slice(0, 200);
    // Only a verified session can claim its own anonymous page view.
    if (user && typeof receipt === 'string' && /^v_[a-f0-9]{48}$/.test(receipt)) {
      const previous = db.visits.find(v => v.id === receipt && v.ip === ip && v.day === day && v.path === page);
      if (previous && (!previous.userId || previous.userId === user.id)) {
        if (!previous.userId) {
          previous.userId = user.id;
          previous.username = user.username;
          previous.signedInAt = new Date().toISOString();
        }
        previous.bytesIn += bytesIn;
        return previous;
      }
    }
    const visit = {
      id: 'v_' + randomBytes(24).toString('hex'),
      day, at: new Date().toISOString(), ip, source,
      region: visitRegion(ip), path: page,
      userId: user?.id || '',
      username: user?.username || '',
      bytesIn: Math.max(0, Number(bytesIn) || 0),
      bytesOut: Math.max(0, Number(bytesOut) || 0),
      ua: String(ua || '').slice(0, 180),
    };
    db.visits.push(visit);
    pruneOld(day);
    return visit;
  },['visits','traffic']).then(visit => {
    if (visit.region === '查询中') resolveRegion(ip);
    return visit;
  });
}

function resolveRegion(ip) {
  if (pendingRegions.has(ip)) return;
  pendingRegions.add(ip);
  void lookupRegion(ip).then(region => {
    finishActivityRegion(ip,region);
    return mutate(() => {
      if (!missingRegion.has(region)) db.geoCache[ip] = {region, at: new Date().toISOString()};
      else delete db.geoCache[ip];
      for (const item of db.visits) {
        if (item.ip === ip && item.region === '查询中') item.region = region;
      }
    }, ['visits','geoCache']);
  }).catch(console.error).finally(() => pendingRegions.delete(ip));
}

export function recordActivity(userId,kind,{ip,source},hall='') {
  const region=visitRegion(ip);
  logActivity(userId,kind,hall,ip,source,region);
  if (region==='查询中') resolveRegion(ip);
}

// A daily display offset only. Never add simulated visitors to the reports.
export function entranceDisplay(day) {
  const visits = db.visits.filter(visit => visit.day === day);
  const visitors = new Set(visits.map(visit => visit.userId || visit.ip));
  // The first visit has a random ID shared by all subsequent views that day.
  const seed = parseInt(visits[0]?.id.slice(-6) ?? '0', 16);
  return 100 + seed % 101 + visitors.size;
}

export function noteVisitBytes(visitId, bytesOut) {
  return mutate(() => {
    const visit = db.visits.find((item) => item.id === visitId);
    if (visit) visit.bytesOut += Math.max(0, Number(bytesOut) || 0);
  },['visits']);
}

function adminPublic() {
  return { username: db.admin?.username || 'admin' };
}

export function adminUser(token) {
  if (!token || !db.admin) return null;
  const now = Date.now();
  const session = db.adminSessions.find((item) => item.token === token && item.expiresAt > now);
  return session ? adminPublic() : null;
}

export function adminLogin({ username, password }) {
  return mutate(() => {
    const name = String(username ?? '').trim();
    const secret = String(password ?? '');
    if (!db.admin || name !== db.admin.username || !samePassword(secret, db.admin)) {
      throw httpError(401, '管理员账号或密码不对');
    }
    const token = randomBytes(24).toString('hex');
    db.audit.push({at:new Date().toISOString(),field:'login',operator:name,value:'登录后台'});
    db.adminSessions.push({ token, expiresAt: Date.now() + 12 * 3600 * 1000 });
    db.adminSessions = db.adminSessions.filter((item) => item.expiresAt > Date.now()).slice(-40);
    return { token, admin: adminPublic() };
  },['adminSessions','audit']);
}

export function adminLogout(token) {
  return mutate(() => {
    db.adminSessions = db.adminSessions.filter((item) => item.token !== token);
  });
}

function dayOrToday(day) {
  const value = String(day || '').trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : todayKey();
}

function exchangeRows() {
  return db.ledger.filter((entry) => entry.kind === 'exchange' || String(entry.reason || '').startsWith('兑换'));
}

export function adminOverview(day) {
  const key = dayOrToday(day);
  const visits = db.visits.filter((item) => item.day === key);
  const ips = new Set(visits.map((item) => item.ip));
  const traffic = db.traffic.find((item) => item.day === key) || { bytesIn: 0, bytesOut: 0, hits: 0 };
  const checkins = db.ledger.filter((entry) => entry.kind === 'checkin' && entry.day === key);
  const exchanges = exchangeRows().filter((entry) => entry.day === key);
  const regions = {};
  for (const visit of visits) {
    const region = visit.region || '未知区域';
    regions[region] = (regions[region] || 0) + 1;
  }
  return {
    day: key,
    visits: visits.length,
    uniqueIps: ips.size,
    bytesIn: traffic.bytesIn,
    bytesOut: traffic.bytesOut,
    hits: traffic.hits,
    checkins: checkins.length,
    exchanges: exchanges.length,
    exchangeCoins: exchanges.reduce((sum, entry) => sum + Math.abs(entry.delta || 0), 0),
    regions: Object.entries(regions)
      .map(([region, count]) => ({ region, count }))
      .sort((a, b) => b.count - a.count),
  };
}

export function adminVisits(day) {
  const key = dayOrToday(day);
  const visits = db.visits.filter((item) => item.day === key);
  const grouped = new Map();
  for (const visit of visits) {
    const identity = visit.userId || (visit.username ? 'name:'+visit.username : '');
    const group = JSON.stringify([visit.ip,identity]);
    const row = grouped.get(group) || {
      userId: visit.userId || '',
      ip: visit.ip,
      region: visit.region || '未知区域',
      visits: 0,
      bytesIn: 0,
      bytesOut: 0,
      firstAt: visit.at,
      lastAt: visit.at,
      users: new Set(),
      paths: new Set(),
    };
    row.visits += 1;
    row.bytesIn += visit.bytesIn || 0;
    row.bytesOut += visit.bytesOut || 0;
    if (visit.at < row.firstAt) row.firstAt = visit.at;
    if (visit.at > row.lastAt) row.lastAt = visit.at;
    if (visit.region && visit.region !== '查询中') row.region = visit.region;
    if (visit.username) row.users.add(visit.username);
    if (visit.path) row.paths.add(visit.path);
    grouped.set(group, row);
  }
  return {
    day: key,
    geoEnabled: geoEnabled(),
    rows: [...grouped.values()]
      .map((row) => ({
        userId: row.userId,
        ip: row.ip,
        region: row.region,
        visits: row.visits,
        bytesIn: row.bytesIn,
        bytesOut: row.bytesOut,
        firstAt: row.firstAt,
        lastAt: row.lastAt,
        users: [...row.users],
        paths: [...row.paths].slice(0, 8),
      }))
      .sort((a, b) => b.visits - a.visits || a.ip.localeCompare(b.ip)),
    recent: visits
      .slice()
      .reverse()
      .slice(0, 80)
      .map((visit) => ({
        at: visit.at,
        ip: visit.ip,
        userId: visit.userId || '',
        source: visit.source || '',
        signedInAt: visit.signedInAt,
        region: visit.region,
        path: visit.path,
        username: visit.username || '',
        bytesIn: visit.bytesIn,
        bytesOut: visit.bytesOut,
      })),
  };
}

export function adminCheckins(day) {
  const key = dayOrToday(day);
  const dayRows = db.ledger
    .filter((entry) => entry.kind === 'checkin' && entry.day === key)
    .map((entry) => ({
      userId: entry.userId,
      username: usernameOf(entry.userId),
      at: entry.at,
      coins: entry.delta,
    }))
    .sort((a, b) => b.at.localeCompare(a.at));
  const users = db.users
    .filter((user) => !user.email || user.verifiedAt)
    .map((user) => {
      const all = db.ledger.filter((entry) => entry.userId === user.id && entry.kind === 'checkin');
      const last = all[all.length - 1];
      return {
        userId: user.id,
        username: user.username,
        checkedOnDay: all.some((entry) => entry.day === key),
        total: all.length,
        lastAt: last?.at || '',
        lastDay: last?.day || '',
      };
    })
    .sort((a, b) => Number(b.checkedOnDay) - Number(a.checkedOnDay) || a.username.localeCompare(b.username, 'zh'));
  return { day: key, rows: dayRows, users };
}

export function adminExchanges(day) {
  const key = dayOrToday(day);
  const rows = exchangeRows()
    .filter((entry) => entry.day === key)
    .map((entry) => ({
      userId: entry.userId,
      username: usernameOf(entry.userId),
      quantity:entry.quantity||1,
      goodsId: entry.goodsId || '',
      goodsName: entry.goodsName || String(entry.reason || '').replace(/^兑换/, ''),
      coins: Math.abs(entry.delta || 0),
      at: entry.at,
    }))
    .sort((a, b) => b.at.localeCompare(a.at));
  const users = db.users
    .filter((user) => !user.email || user.verifiedAt)
    .map((user) => {
      const mine = exchangeRows().filter((entry) => entry.userId === user.id);
      const dayMine = mine.filter((entry) => entry.day === key);
      const bag = catalog().map((goods) => ({
        id: goods.id,
        name: goods.name,
        count: db.bags.find((item) => item.userId === user.id && item.goodsId === goods.id)?.count || 0,
      })).filter((item) => item.count > 0);
      return {
        userId: user.id,
        username: user.username,
        balance:balanceOf(user.id),
        dayCount: dayMine.length,
        dayCoins: dayMine.reduce((sum, entry) => sum + Math.abs(entry.delta || 0), 0),
        totalCount: mine.length,
        bag,
      };
    })
    .sort((a, b) => b.dayCount - a.dayCount || a.username.localeCompare(b.username, 'zh'));
  return { day: key, rows, users };
}

function accountCard(user) {
  const {id,username,createdAt,verifiedAt,email}=user;
  return {id,username,createdAt,verifiedAt,active:isActive(user),
    email:email ? email.replace(/^(.).*@/u,'$1***@') : ''};
}

export function adminAccounts({q='',status='',sort='',page='1'}={}) {
  const term=q.trim().toLowerCase().slice(0,120);
  const today=todayKey();
  const {latest,matches}=activitySummary(term);
  const logins=new Map(latest.map(({userId,...info})=>[userId,info]));
  const matched=new Set(matches.map(row=>row.userId));
  const lastVisit=new Map();
  const balances=new Map();
  for (const row of db.ledger) balances.set(row.userId,(balances.get(row.userId)||0)+row.delta);
  for (const row of db.visits) {
    if (!row.userId) continue;
    lastVisit.set(row.userId,{at:row.at,ip:row.ip,region:row.region});
    if (term && [row.ip,row.region].some(v=>v?.toLowerCase().includes(term))) matched.add(row.userId);
  }
  const stats={total:db.users.length,active:0,pending:0,today:0};
  const rows=[];
  for (const user of db.users) {
    const login=logins.get(user.id);
    const active=isActive(user);
    const signedToday=login && todayKey(new Date(login.at))===today;
    stats[active?'active':'pending']++;
    if (signedToday) stats.today++;
    if (status==='today' && !signedToday || status==='active' && !active || status==='pending' && active) continue;
    if (term && !matched.has(user.id) && ![user.id,user.username,user.email].some(v=>v?.toLowerCase().includes(term))) continue;
    rows.push({...accountCard(user),balance:balances.get(user.id)||0,login,visit:lastVisit.get(user.id)});
  }
  rows.sort((a,b)=>(sort==='balance' ? b.balance-a.balance :
    sort==='created' ? 0 : (b.login?.at||'').localeCompare(a.login?.at||'')) ||
    (b.createdAt||'').localeCompare(a.createdAt||'') || a.id.localeCompare(b.id));
  const pages=Math.max(1,Math.ceil(rows.length/20));
  const current=Math.min(pages, Math.max(1,parseInt(page,10)||1));
  return {stats,total:rows.length,page:current,pages,rows:rows.slice((current-1)*20,current*20)};
}

export function adminAccount(id) {
  const user=db.users.find(u=>u.id===id);
  if (!user) throw httpError(404,'未找到该用户');
  const events=activityFor(id);
  const visits=db.visits.filter(v=>v.userId===id && Date.parse(v.at)>=Date.now()-90*86400000)
    .map(({at,ip,region,source,path,signedInAt})=>({at,ip,region,source,path,kind:'page',signedInAt}));
  const timeline=events.concat(visits).sort((a,b)=>b.at.localeCompare(a.at));
  const goods=new Map(catalog().map(g=>[g.id,g.name]));
  return {...accountCard(user),balance:balanceOf(id),geoEnabled:geoEnabled(),
    login:events.find(e=>e.kind==='login'||e.kind==='activate'),timeline,
    invitedBy:user.invitedBy ? usernameOf(user.invitedBy) : '',
    invited:db.users.filter(u=>u.invitedBy===id && isActive(u)).map(u=>u.username),
    bag:db.bags.filter(item=>item.userId===id && item.count>0)
      .map(item=>({name:goods.get(item.goodsId)||item.goodsId,count:item.count})),
    ledger:coinLog(user).slice(0,50)};
}

export function adminGrants(day) {
  const key = dayOrToday(day);
  const balances = new Map();
  const rows = [];
  for (const entry of db.ledger) {
    balances.set(entry.userId, (balances.get(entry.userId) || 0) + entry.delta);
    if (entry.kind === 'adminGrant' && entry.day === key) {
      rows.push({ id:entry.id, at:entry.at, username:usernameOf(entry.userId),
        amount:entry.delta, operator:entry.operator, note:entry.note });
    }
  }
  const users = db.users.filter(isActive).map(({id,username}) =>
    ({id, username, balance:balances.get(id) || 0}));
  return {day:key, users, rows:rows.reverse()};
}

export function myFeedback(user) {
  return db.feedback.filter(row=>row.userId===user.id).reverse()
    .map(({id,text,status,at,reviewedAt,reward})=>({id,text,status,at,reviewedAt,reward}));
}

export function submitFeedback(user,body) {
  return mutate(()=>{
    const text=typeof body?.text==='string'?body.text.trim():'';
    if(!text || text.length>500) throw httpError(400,'请填写意见，最多 500 字。');
    if(db.feedback.some(row=>row.userId===user.id && row.text===text)){
      throw httpError(409,'这条意见已提交，请查看下方记录。');
    }
    db.feedback.push({id:id('fb'),userId:user.id,text,status:'pending',at:new Date().toISOString()});
    return myFeedback(user);
  },['feedback']);
}

export function adminFeedback(){
  const names=new Map(db.users.map(u=>[u.id,u.username]));
  return db.feedback.slice().reverse().map(row=>({...row,username:names.get(row.userId)}));
}

export function reviewFeedback(token,body){
  return mutate(()=>{
    const admin=adminUser(token);
    if(!admin) throw httpError(401,'请先登录后台');
    const {id,status}=body??{};
    if(!['accepted','declined'].includes(status)) throw httpError(400,'审核结果无效');
    const row=db.feedback.find(item=>item.id===id);
    if(!row) throw httpError(404,'未找到该意见');
    if(row.status===status) return row;
    if(row.status!=='pending') throw httpError(409,'该意见已处理，请刷新查看。');
    if(status==='accepted'){
      if(!db.users.some(u=>u.id===row.userId && isActive(u))) throw httpError(409,'提交账号不可用');
      if(!Number.isSafeInteger(balanceOf(row.userId)+FEEDBACK_REWARD)) throw httpError(400,'余额超出范围');
      addCoin(row.userId,FEEDBACK_REWARD,'意见采纳奖励',todayKey(),{
        kind:'feedbackReward',feedbackId:id,operator:admin.username
      });
      row.reward=FEEDBACK_REWARD;
    }
    Object.assign(row,{status,reviewedAt:new Date().toISOString(),operator:admin.username});
    return row;
  },['feedback','ledger']);
}

export function grantCoins(token, body) {
  return mutate(() => {
    const admin = adminUser(token);
    if (!admin) throw httpError(401, '请先登录后台');
    const {userId, amount, requestId, note = ''} = body ?? {};
    if (!Number.isSafeInteger(amount) || amount <= 0) throw httpError(400, '金币数量须为正整数。');
    if (typeof requestId !== 'string' || !/^[a-f0-9]{32}$/.test(requestId)) throw httpError(400, '发放编号无效。');
    if (typeof note !== 'string' || note.length > 100) throw httpError(400, '备注最多 100 字。');
    const user = db.users.find(u => u.id === userId && isActive(u));
    if (!user) throw httpError(404, '未找到可发放的用户。');
    const prior = db.ledger.find(e => e.kind === 'adminGrant' && e.requestId === requestId);
    if (prior) {
      if (prior.userId !== userId || prior.delta !== amount || prior.note !== note.trim()) {
        throw httpError(409, '该编号已用于另一笔发放，请核对记录。');
      }
      return {balance:balanceOf(userId), day:prior.day};
    }
    const balance = balanceOf(userId) + amount;
    if (!Number.isSafeInteger(balance)) throw httpError(400, '发放后余额超出范围。');
    const day = todayKey();
    addCoin(userId, amount, '管理员发放', day, {
      kind:'adminGrant', operator:admin.username, requestId, note:note.trim(),
    });
    return {balance, day};
  });
}

function catalog(){
  return TEMPLE_GOODS.map(g=>({...g,coins:db.settings.prices[g.id]??g.coins}));
}
function rewards(){return {...REWARDS,...db.settings.rewards}}
function repeated(rows,user,requestId,goodsId,quantity,hall){
  if(requestId===undefined) return false;
  if(typeof requestId!=='string'||!/^[0-9a-f]{32}$/.test(requestId)) throw httpError(400,'交易编号不正确');
  const row=rows.find(r=>r.userId===user.id&&r.requestId===requestId);
  if(row&&(row.goodsId!==goodsId||(row.quantity??1)!==quantity||row.hall!==hall)) throw httpError(409,'交易编号已使用');
  return Boolean(row);
}
export function archive(user,body){
  const current=db.archives.find(r=>r.userId===user.id);
  if(!body) return current||{revision:0,data:null};
  return mutate(()=>{
    if(body.revision!==(current?.revision??0)) throw httpError(409,'云端内容有更新，请重新读取确认');
    const data=body.data;
    if(data!==null && (!data?.profile?.name || !Array.isArray(data?.book?.rites))) throw httpError(400,'礼佛簿格式不正确');
    const next={userId:user.id,data,revision:body.revision+1,at:new Date().toISOString()};
    if(current) Object.assign(current,next);
    else db.archives.push(next);
    return next;
  },['archives']);
}
export function coinLog(user){
  return db.ledger.filter(e=>e.userId===user.id).reverse().map(({at,reason,delta,id})=>({at,reason,delta,id}));
}
export function hallEvent(user,{hall,action}){
  if(typeof hall!=='string'||!/^[a-z]{2,20}$/.test(hall)||!['visit','bow','enter'].includes(action)) throw httpError(400,'记录无效');
  if(action==='enter') return {ok:true}; // Do not count an entry as another courtyard visit.
  return mutate(()=>{
    const day=todayKey();
    let row=db.events.find(e=>e.day===day&&e.hall===hall&&e.userId===user.id);
    if(!row){row={hall,userId:user.id,day,visit:0,bow:0};db.events.push(row)}
    row[action]++;
    return {ok:true};
  },['events']);
}
export function operations(day){
  const key=dayOrToday(day);
  const yesterday=todayKey(new Date(Date.parse(key+'T12:00:00+08:00')-86400000));
  const active=d=>new Set(db.visits.filter(v=>v.day===d&&v.userId).map(v=>v.userId).concat(db.events.filter(e=>e.day===d).map(e=>e.userId)));
  const users=active(key), prior=active(yesterday);
  const halls={};
  for(const row of db.events.filter(r=>r.day===key)){
    const totals=halls[row.hall]??={visit:0,bow:0};
    totals.visit+=row.visit; totals.bow+=row.bow;
  }
  const goods=catalog().filter(g=>g.kind!=='premium').map(g=>({
    id:g.id,name:g.name,coins:g.coins,
    sold:db.ledger.filter(e=>e.kind==='exchange'&&e.day===key&&e.goodsId===g.id).reduce((n,e)=>n+(e.quantity||1),0),
    used:db.itemUses.filter(e=>e.goodsId===g.id&&todayKey(new Date(e.at))===key).length,
    stock:db.bags.filter(e=>e.goodsId===g.id).reduce((n,e)=>n+e.count,0)
  }));
  return {goods,halls,rewards:rewards(),announcement:db.settings.announcement,event:db.settings.calendar?.[key]||'',
    active:users.size, prior:prior.size, returning:[...prior].filter(id=>users.has(id)).length,
    joined:db.users.filter(u=>isActive(u)&&todayKey(new Date(u.verifiedAt||u.createdAt))===key).length,
    backups:backups(),audit:db.audit.slice(-50).reverse(),uptime:Math.floor(process.uptime())};
}
export function changeSetting(admin,{field,key,value}){
  return mutate(()=>{
    if(field==='backup') value=backup(true);
    else if(field==='calendar'&&typeof key==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(key)&&typeof value==='string'&&value.length<=100){
      db.settings.calendar??={};
      if(value.trim())db.settings.calendar[key]=value.trim();
      else delete db.settings.calendar[key];
    }
    else if(field==='announcement'&&typeof value==='string'&&value.length<=100) db.settings.announcement=value.trim();
    else if(Number.isSafeInteger(value)&&value>=1&&value<=10000&&(
      field==='prices'&&TEMPLE_GOODS.some(g=>g.id===key&&g.kind!=='premium')||
      field==='rewards'&&Object.hasOwn(REWARDS,key)
    )) db.settings[field][key]=value;
    else throw httpError(400,'设置无效');
    db.audit.push({at:new Date().toISOString(),operator:admin.username,field,key,value});
    return {ok:true};
  },['audit','settings']);
}


// Keep legacy monetary reference values out of the coin ledger.
const terms = [[1,'一个月',100],[3,'三个月',290],[12,'一年',990],[36,'三年',2680],[0,'永久',9990]];
const kin=['父亲','母亲','祖父','祖母','外祖父','外祖母','配偶','子女','兄弟','姐妹','亲属','恩师','朋友','其他'];
const towerPurposes=[
  {kind:'memorial',label:'往生荐亡',relations:kin,prayers:{
    往生净土:'愿以此功德回向故亲，离苦得乐，往生净土。',
    追思报恩:'感念往昔慈恩，愿以此功德回向故亲，蒙佛慈悲接引，得大安乐。',
    荐拔先祖:'愿以此功德回向历代先祖，愿诸先灵离苦得乐，同生净土。',
  }},
  {kind:'living',label:'在世祈福',relations:['本人',...kin],prayers:{
    平安:'愿身心安泰，六时吉祥。',病愈:'愿病苦消除，早得康宁。',延寿:'愿福慧增长，寿命绵长。',
  }},
];
const towerKeys = ['towerPeople','towerShrines','towerTickets','towerLog','towerCoins'];
const plans = () => terms.map(([months,label,coins])=>({months,label,coins:db.towerCoins[months]??coins}));
const lit = (row,at) => !row.withdrawn && (!row.until || row.until>at);
function extendTerm(start,months) {
  if (!months) return null;
  const date=new Date(start);
  const day=date.getUTCDate();
  date.setUTCMonth(date.getUTCMonth()+months,1);
  const last=new Date(date);
  last.setUTCMonth(last.getUTCMonth()+1,0);
  date.setUTCDate(Math.min(day,last.getUTCDate()));
  return date.toISOString();
}

export function towerView(user) {
  const at=new Date().toISOString();
  return {
    purposes:towerPurposes,plans:plans(),balance:user?balanceOf(user.id):0,
    tickets:db.towerTickets.filter(t=>t.userId===user?.id&&!t.used).map(({id,months})=>({id,months})),
    people:db.towerPeople.filter(p=>p.userId===user?.id).map(({id,relation,number})=>({id,relation,number})),
    mine:db.towerShrines.filter(s=>s.userId===user?.id)
      .map(({id,slot,deity,personId,hope,until,withdrawn,kind=null})=>({id,slot,deity,personId,hope,until,withdrawn,kind})),
    others:db.towerShrines.filter(s=>s.userId!==user?.id&&lit(s,at)).map(({slot,deity})=>({slot,deity})),
  };
}

export function towerReport() {
  const users=db.users.filter(isActive).map(({id,username})=>({id,username}));
  return {
    users,plans:plans(),orders:db.towerLog.slice().reverse(),
    shrines:db.towerShrines.map(({id,userId,slot,deity,from,until,withdrawn,kind=null})=>({id,userId,slot,deity,from,until,withdrawn,kind})).reverse(),
    tickets:db.towerTickets.filter(t=>!t.used),
  };
}

export function manageTower(token,body) {
  return mutate(()=>{
    const admin=adminUser(token);
    if (!admin) throw httpError(401,'请先登录后台');
    const {action,months,coins,userId,requestId}=body??{};
    const plan=plans().find(p=>p.months===months);
    if (!plan) throw httpError(400,'供奉期限无效');
    const entry={id:id('order'),action,months,operator:admin.username,at:new Date().toISOString()};
    if (action==='price') {
      if (!Number.isSafeInteger(coins)||coins<1||coins>99999999) throw httpError(400,'金币数须为 1 至 99999999 的整数');
      db.towerCoins[months]=coins;
      db.towerLog.push({...entry,coins});
    } else if (action==='grant') {
      if (!db.users.some(u=>u.id===userId&&isActive(u))) throw httpError(404,'请选择已激活的账号');
      if (typeof requestId!=='string'||!/^[a-f0-9]{32}$/.test(requestId)) throw httpError(400,'发放编号无效');
      const prev=db.towerTickets.find(t=>t.requestId===requestId);
      if (prev) {
        if (prev.userId!==userId||prev.months!==months) throw httpError(409,'发放编号已使用');
        return towerReport();
      }
      const ticket={id:id('ticket'),requestId,months,userId,at:entry.at};
      db.towerTickets.push(ticket);
      db.towerLog.push({...entry,userId,ticketId:ticket.id,coins:0});
    } else throw httpError(400,'操作无效');
    return towerReport();
  },towerKeys);
}

export function towerAction(user,body) {
  return mutate(()=>{
    const {action,userId,shrineId,ticketId,slot,deity,relation,hope}=body??{};
    if (!user||user.id!==userId) throw httpError(403,'请重新登录当前账号');
    const at=new Date().toISOString();
    const entry={id:id('order'),action,at,userId};
    let row=db.towerShrines.find(s=>s.id===shrineId&&s.userId===userId&&lit(s,at));
    if (action==='withdraw') {
      if (!row) throw httpError(409,'此供奉已失效');
      row.withdrawn=true;
      db.towerLog.push({...entry,slot:row.slot,shrineId});
      return towerView(user);
    }
    const ticket=ticketId && db.towerTickets.find(t=>t.id===ticketId&&t.userId===userId&&!t.used);
    const months=ticket?ticket.months:body.months;
    const plan=plans().find(p=>p.months===months);
    let coins=0;
    if (!ticket) {
      if (ticketId||body.payment!=='coins') throw httpError(409,'供奉牌已使用或不存在，请刷新核对');
      const {requestId}=body;
      if (typeof requestId!=='string'||!/^[a-f0-9]{32}$/.test(requestId)) throw httpError(400,'供奉编号无效');
      const prior=db.towerLog.find(o=>o.userId===userId&&o.requestId===requestId);
      if (prior) {
        if (prior.action!==action||prior.months!==months||prior.coins!==body.coins||
            (action==='renew'?prior.shrineId!==shrineId:prior.slot!==slot)) throw httpError(409,'该编号已用于其他供奉');
        return towerView(user);
      }
      if (!plan||plan.coins!==body.coins) throw httpError(409,'供奉所需金币已调整，请重新确认');
      if (db.towerTickets.some(t=>t.userId===userId&&!t.used&&t.months===months)) throw httpError(409,'已有同期限供奉牌，请使用赠牌');
      if (action==='renew'&&row?.until!==body.expectedUntil) throw httpError(409,'供奉期限已变更，请重新确认');
      coins=plan.coins;
      if (balanceOf(userId)<coins) throw httpError(402,'金币不足，未扣款');
      entry.requestId=requestId;
    }
    if (action==='renew') {
      if (!row||!row.until) throw httpError(409,'仅可续供未到期的定期龛位');
      row.until=extendTerm(row.until,months);
    } else if (action==='offer') {
      if (!Number.isInteger(slot)||slot<0||slot>=7*7*48||!['guanyin','maitreya'].includes(deity)) throw httpError(400,'请选择龛位和佛像');
      if (db.towerShrines.some(s=>s.slot===slot&&lit(s,at))) throw httpError(409,'此龛已有供奉，请另择空龛');
      if (db.towerShrines.filter(s=>s.userId===userId&&lit(s,at)).length>=20) throw httpError(409,'同时供奉最多 20 位');
      const prayer=typeof body.prayer==='string'?body.prayer.trim():'';
      const purpose=towerPurposes.find(p=>p.kind===(body.kind===undefined?'living':body.kind));
      if (!purpose||typeof hope!=='string'||!Object.hasOwn(purpose.prayers,hope)||!prayer||prayer.length>80) throw httpError(400,'请核对所求与祈愿词');
      const people=db.towerPeople.filter(p=>p.userId===userId);
      let person;
      if (body.personId) {
        person=people.find(p=>p.id===body.personId);
        if (!person||!purpose.relations.includes(person.relation)) throw httpError(400,'请选择与供奉类型相符的亲友');
      } else {
        const name=typeof body.name==='string'?body.name.trim():'';
        const birth=body.birth??'';
        if (!name||name.length>20||!purpose.relations.includes(relation)) throw httpError(400,'请核对供奉者姓名和称谓');
        if (typeof birth!=='string'||(birth&&(!/^[1-9][0-9]{3}-(0[1-9]|1[0-2])$/.test(birth)||birth>todayKey().slice(0,7)))) throw httpError(400,'请核对出生年月');
        person=people.find(p=>p.name===name&&p.birth===birth&&p.relation===relation);
        if (!person) {
          person={id:id('person'),userId,name,birth,relation,number:people.length+1};
          db.towerPeople.push(person);
        }
      }
      row={id:id('shrine'),kind:purpose.kind,slot,userId,deity,personId:person.id,hope,prayer,from:at,until:extendTerm(at,months),withdrawn:false};
      db.towerShrines.push(row);
    } else throw httpError(400,'操作无效');
    if (ticket) ticket.used=entry.id;
    else addCoin(userId,-coins,'延寿塔'+(action==='renew'?'续供':'供奉')+' · '+plan.label,todayKey(),{
      kind:'tower',orderId:entry.id,
    });
    db.towerLog.push({...entry,ticketId,slot:row.slot,shrineId:row.id,months,coins,until:row.until});
    return towerView(user);
  },[...towerKeys,'ledger']);
}
