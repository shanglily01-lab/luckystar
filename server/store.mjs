import { createHash, randomBytes, randomInt, scryptSync, timingSafeEqual } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { COSTS, FEATURE_LABEL, REWARDS, TEMPLE_GOODS, WELCOME_GOODS, todayKey } from './economy.mjs';
import { lookupRegion, privateRegion } from './visits.mjs';

const file = join(dirname(fileURLToPath(import.meta.url)), 'data', 'db.json');
const VISIT_KEEP_DAYS = 90;

function empty() {
  return {
    users: [],
    sessions: [],
    ledger: [],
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

function load() {
  try {
    if (!existsSync(file)) return empty();
    const data = { ...empty(), ...JSON.parse(readFileSync(file, 'utf8')) };
    data.visits = Array.isArray(data.visits) ? data.visits : [];
    data.traffic = Array.isArray(data.traffic) ? data.traffic : [];
    data.geoCache = data.geoCache && typeof data.geoCache === 'object' ? data.geoCache : {};
    data.adminSessions = Array.isArray(data.adminSessions) ? data.adminSessions : [];
    return data;
  } catch {
    return empty();
  }
}

const db = load();
let chain = Promise.resolve();

function persist() {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify(db, null, 2));
}

function mutate(fn) {
  const run = chain.then(() => {
    const result = fn();
    persist();
    return result;
  });
  chain = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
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

function ensureAdmin() {
  const username = String(process.env.LUCKYSTAR_ADMIN_USER || 'admin').trim() || 'admin';
  const password = String(process.env.LUCKYSTAR_ADMIN_PASSWORD || 'qiyun-admin');
  if (!db.admin || db.admin.username !== username || process.env.LUCKYSTAR_ADMIN_PASSWORD) {
    if (!db.admin || db.admin.username !== username || !samePassword(password, db.admin)) {
      const passwordRecord = hashPassword(password);
      db.admin = { username, salt: passwordRecord.salt, hash: passwordRecord.hash };
      persist();
    }
  }
}

export function prepareAdmin() {
  ensureAdmin();
}

export function sessionUser(token) {
  if (!token) return null;
  const now = Date.now();
  const session = db.sessions.find((item) => item.token === token && item.expiresAt > now);
  if (!session) return null;
  return db.users.find((user) => user.id === session.userId) ?? null;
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
          .map((item) => ({ username: item.username, at: item.verifiedAt || item.createdAt }))
      : [],
    unlocks: user
      ? db.unlocks.filter((item) => item.userId === user.id && item.day === day).map((item) => item.feature)
      : [],
    costs: COSTS,
    rewards: REWARDS,
    ledger: user
      ? db.ledger
          .filter((entry) => entry.userId === user.id)
          .slice(-20)
          .reverse()
          .map((entry) => ({ delta: entry.delta, reason: entry.reason, at: entry.at }))
      : [],
    itemUses: uses.slice(-40).reverse(),
    figures: uses.filter(item => item.kind === 'figure').map(item => item.goodsId),
    lights: [...new Map(uses.filter(item => item.until && Date.parse(item.until) > Date.now()).map(item => [item.hall, item])).values()],
    bag: TEMPLE_GOODS.map((goods) => ({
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
  addCoin(user.id, REWARDS.register, '注册赠送');
  for (const [goodsId, count] of Object.entries(WELCOME_GOODS)) {
    db.bags.push({ userId: user.id, goodsId, count });
  }
  if (user.invitedBy) {
    const inviter = db.users.find((item) => item.id === user.invitedBy);
    if (inviter) addCoin(inviter.id, REWARDS.inviter, `邀请 ${user.username} 注册`);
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
    const user = db.users.find((item) => item.username.toLowerCase() === name.toLowerCase());
    if (!user || !samePassword(secret, user)) throw httpError(401, '账号或密码不对');
    if (user.email && !user.verifiedAt) throw httpError(403, '这个账号还没激活，请先填写邮箱里的验证码');
    const token = openSession(user.id);
    return { token, snapshot: snapshot(user) };
  });
}

function openSession(userId) {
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
      delta: REWARDS.checkin,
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

export function exchangeTemple(user, goodsId) {
  return mutate(() => {
    const goods = TEMPLE_GOODS.find((item) => item.id === goodsId);
    if (!goods) throw httpError(400, '没有这件供品');
    if (goods.kind === 'premium') throw httpError(403, '延寿塔供奉暂未开放，不能用金币兑换');
    if (goods.kind === 'figure' && (
      db.bags.some(item => item.userId === user.id && item.goodsId === goodsId && item.count > 0) ||
      db.itemUses.some(item => item.userId === user.id && item.goodsId === goodsId)
    )) throw httpError(409, '这尊佛像已在背包或佛龛中');
    if (balanceOf(user.id) < goods.coins) throw httpError(402, '金币不够。可以签到，或邀请朋友');
    addCoin(user.id, -goods.coins, `兑换${goods.name}`, todayKey(), {
      kind: 'exchange',
      goodsId: goods.id,
      goodsName: goods.name,
    });
    const row = db.bags.find((item) => item.userId === user.id && item.goodsId === goodsId);
    if (row) row.count += 1;
    else db.bags.push({ userId: user.id, goodsId, count: 1 });
    return snapshot(user);
  });
}

export function consumeTemple(user, goodsId, hall) {
  return mutate(() => {
    const goods = TEMPLE_GOODS.find(item => item.id === goodsId);
    if (!goods) throw httpError(400, '没有这件供品');
    if (goods.kind === 'premium') throw httpError(403, '延寿塔供奉与续供暂未开放');
    if (!goods.places.includes(hall)) throw httpError(400, '这件道具不能在此处使用');
    const row = db.bags.find(item => item.userId === user.id && item.goodsId === goodsId);
    if (!row || row.count < 1) throw httpError(400, '背包里没有这件供品');
    const previous = db.itemUses.findLast(item => item.userId === user.id && item.goodsId === goodsId && item.hall === hall);
    if (goods.kind === 'figure' && previous) throw httpError(409, '佛龛已有这尊佛像');
    const use = { id: id('use'), userId: user.id, goodsId, kind: goods.kind, hall, at: new Date().toISOString() };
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

export function addTraffic({ bytesIn = 0, bytesOut = 0 } = {}) {
  return mutate(() => {
    const day = todayKey();
    const row = trafficRow(day);
    row.bytesIn += Math.max(0, Number(bytesIn) || 0);
    row.bytesOut += Math.max(0, Number(bytesOut) || 0);
    row.hits += 1;
    pruneOld(day);
  });
}

export function recordVisit({ ip, path, user, bytesIn = 0, bytesOut = 0, ua = '' }) {
  return mutate(() => {
    const day = todayKey();
    const cached = db.geoCache[ip];
    const visit = {
      id: id('v'),
      day,
      at: new Date().toISOString(),
      ip,
      region: cached?.region || privateRegion(ip) || '查询中',
      path: String(path || '/').slice(0, 200),
      userId: user?.id || '',
      username: user?.username || '',
      bytesIn: Math.max(0, Number(bytesIn) || 0),
      bytesOut: Math.max(0, Number(bytesOut) || 0),
      ua: String(ua || '').slice(0, 180),
    };
    db.visits.push(visit);
    pruneOld(day);
    return visit;
  }).then(async (visit) => {
    if (visit.region !== '查询中') return visit;
    const region = (await lookupRegion(visit.ip)) || '未知区域';
    return mutate(() => {
      db.geoCache[visit.ip] = { region, at: new Date().toISOString() };
      for (const item of db.visits) {
        if (item.ip === visit.ip && (item.region === '查询中' || item.region === '未知区域')) item.region = region;
      }
      return { ...visit, region };
    });
  });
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
    if (visit) visit.bytesOut = Math.max(0, Number(bytesOut) || 0);
  });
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
    ensureAdmin();
    const name = String(username ?? '').trim();
    const secret = String(password ?? '');
    if (!db.admin || name !== db.admin.username || !samePassword(secret, db.admin)) {
      throw httpError(401, '管理员账号或密码不对');
    }
    const token = randomBytes(24).toString('hex');
    db.adminSessions.push({ token, expiresAt: Date.now() + 12 * 3600 * 1000 });
    db.adminSessions = db.adminSessions.filter((item) => item.expiresAt > Date.now()).slice(-40);
    return { token, admin: adminPublic() };
  });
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
    const row = grouped.get(visit.ip) || {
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
    grouped.set(visit.ip, row);
  }
  return {
    day: key,
    rows: [...grouped.values()]
      .map((row) => ({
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
      const bag = TEMPLE_GOODS.map((goods) => ({
        id: goods.id,
        name: goods.name,
        count: db.bags.find((item) => item.userId === user.id && item.goodsId === goods.id)?.count || 0,
      })).filter((item) => item.count > 0);
      return {
        userId: user.id,
        username: user.username,
        dayCount: dayMine.length,
        dayCoins: dayMine.reduce((sum, entry) => sum + Math.abs(entry.delta || 0), 0),
        totalCount: mine.length,
        bag,
      };
    })
    .sort((a, b) => b.dayCount - a.dayCount || a.username.localeCompare(b.username, 'zh'));
  return { day: key, rows, users };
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
