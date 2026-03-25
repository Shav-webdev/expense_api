/**
 * API + Swagger share one port. In local dev, 3000 is reserved for typical Next.js;
 * use 3001 unless API_ALLOW_PORT_3000=true.
 */
export function resolveListenPort(): number {
  const isProd = process.env.NODE_ENV === 'production';
  const raw = process.env.PORT;
  const parsed = raw !== undefined && raw !== '' ? parseInt(raw, 10) : NaN;
  const fallback = 3001;
  const p = Number.isFinite(parsed) && parsed > 0 && parsed <= 65535 ? parsed : fallback;

  if (!isProd && p === 3000 && process.env.API_ALLOW_PORT_3000 !== 'true') {
    return fallback;
  }
  return p;
}
