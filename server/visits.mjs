const PRIVATE_V4 = [
  /^127\./,
  /^10\./,
  /^192\.168\./,
  /^169\.254\./,
  /^172\.(1[6-9]|2\d|3[0-1])\./,
];

export function normalizeIp(raw) {
  let ip = String(raw || '').trim();
  if (ip.startsWith('::ffff:')) ip = ip.slice(7);
  if (ip === '::1') return '127.0.0.1';
  return ip || '0.0.0.0';
}

export function isPrivateIp(ip) {
  const value = normalizeIp(ip);
  if (value === '0.0.0.0' || value === '127.0.0.1') return true;
  if (value.includes(':')) {
    return value === '::1' || value.startsWith('fc') || value.startsWith('fd') || value.startsWith('fe80');
  }
  return PRIVATE_V4.some((rule) => rule.test(value));
}

export function clientIp(req) {
  if (process.env.LUCKYSTAR_TRUST_PROXY === '1') {
    const forwarded = String(req.headers['x-forwarded-for'] || '')
      .split(',')[0]
      .trim();
    if (forwarded) return normalizeIp(forwarded);
    const real = String(req.headers['x-real-ip'] || '').trim();
    if (real) return normalizeIp(real);
  }
  return normalizeIp(req.socket?.remoteAddress);
}

export function privateRegion(ip) {
  return isPrivateIp(ip) ? '本机或内网' : '';
}

export async function lookupRegion(ip) {
  const local = privateRegion(ip);
  if (local) return local;
  if (!process.env.LUCKYSTAR_GEO_URL?.startsWith('https://')) return '未启用属地查询';
  try {
    const response = await fetch(
      process.env.LUCKYSTAR_GEO_URL.replace('{ip}',encodeURIComponent(ip)), {signal:AbortSignal.timeout(1800)},
    );
    const data = await response.json();
    if (data?.status === 'success') {
      return [data.country, data.regionName, data.city].filter(Boolean).join(' ') || '未知区域';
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
