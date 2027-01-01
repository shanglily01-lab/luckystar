import {offlineReady, offlineRegion} from './offlineGeo.mjs';
import { isIP } from 'node:net';

function parseAddress(raw) {
  let ip = String(raw ?? '').trim().toLowerCase();
  const socket = ip.match(/^\[([^\]]+)\](?::\d+)?$/) || ip.match(/^([0-9.]+):\d+$/);
  if (socket) ip = socket[1];
  const family = isIP(ip);
  if (family === 4) return ip;
  if (family !== 6 || ip.includes('%')) return '';
  ip = new URL('http://['+ip+']/').hostname.slice(1,-1);
  if (ip === '::1') return '127.0.0.1';
  const mapped = ip.match(/^::ffff:([0-9a-f]+):([0-9a-f]+)$/);
  if (!mapped) return ip;
  return mapped.slice(1).flatMap(hex => [parseInt(hex,16) >> 8, parseInt(hex,16) & 255]).join('.');
}

export function normalizeIp(raw) {
  return parseAddress(raw) || '0.0.0.0';
}

export function isPrivateIp(ip) {
  const value = normalizeIp(ip);
  if (value.includes(':')) return /^(?:fc|fd|fe[89ab]|ff|::)/.test(value);
  const [a,b] = value.split('.').map(Number);
  return a === 0 || a === 10 || a === 127 || a >= 224 ||
    (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168);
}

export function clientAddress(req) {
  const peer = normalizeIp(req.socket?.remoteAddress);
  const setting = process.env.LUCKYSTAR_TRUST_PROXY?.trim();
  const direct = { ip:peer, source:'socket' };
  if (setting === '0') return direct;
  // Same-host Nginx by default. Explicitly list other trusted proxy addresses.
  const trusted = new Set(['127.0.0.1']);
  if (setting && setting !== '1') {
    for (const value of setting.split(',')) {
      const address = parseAddress(value);
      if (address) trusted.add(address);
    }
  }
  if (!trusted.has(peer)) return direct;
  const chain = String(req.headers['x-forwarded-for'] || '').split(',');
  if (chain.at(-1)?.trim()) {
    // Walk from the nearest hop, never skip an invalid or untrusted hop.
    for (let i = chain.length - 1; i >= 0; --i) {
      const ip = parseAddress(chain[i]);
      if (!ip) return direct;
      if (!trusted.has(ip) || i === 0) return {ip,source:'X-Forwarded-For'};
    }
  }
  const ip = parseAddress(req.headers['x-real-ip']);
  return ip ? {ip,source:'X-Real-IP'} : direct;
}

export function clientIp(req) {
  return clientAddress(req).ip;
}

export function geoEnabled() {
  return offlineReady() || remoteGeoEnabled();
}

export function remoteGeoEnabled() {
  const template = process.env.LUCKYSTAR_GEO_URL;
  return !!template?.startsWith('https://') && template.includes('{ip}');
}

export function privateRegion(ip) {
  return isPrivateIp(ip) ? '本机或内网' : '';
}

export async function lookupRegion(ip) {
  const local = privateRegion(ip);
  if (local) return local;
  if (!remoteGeoEnabled()) return offlineRegion(normalizeIp(ip));
  try {
    const response = await fetch(
      process.env.LUCKYSTAR_GEO_URL.replace('{ip}',encodeURIComponent(ip)), {signal:AbortSignal.timeout(1800)},
    );
    if (!response.ok) return '未知区域';
    const data = await response.json();
    if (data?.status === 'success' && (!data.query || parseAddress(data.query) === ip)) {
      return [data.country, data.regionName, data.city].filter(v => typeof v === 'string' && v.trim()).join(' ').slice(0,120) || '未知区域';
    }
  } catch {
    // Region lookup is best-effort; the visit is still recorded.
  }
  return '未知区域';
}

export function formatBytes(bytes) {
  const value = Math.max(0, Number(bytes) || 0);
  if (value < 1024) return `${value} B`;
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`;
  return `${(value / (1024 * 1024)).toFixed(2)} MB`;
}
