import { isIP } from 'node:net';

const WINDOW_MS = 60_000;
const PER_IP_LIMIT = 30;
const GLOBAL_LIMIT = 300;
const buckets = new Map<string, { count: number; resetAt: number }>();

function consumeBucket(key: string, limit: number, now: number): boolean {
  const existing = buckets.get(key);
  if (!existing || existing.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + WINDOW_MS });
    return true;
  }
  if (existing.count >= limit) return false;
  existing.count += 1;
  return true;
}

function resolveClientIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || '';
  const realIp = request.headers.get('x-real-ip')?.trim() || '';
  const cfIp = request.headers.get('cf-connecting-ip')?.trim() || '';
  for (const candidate of [cfIp, realIp, forwarded]) {
    if (candidate && isIP(candidate)) return candidate.toLowerCase();
  }
  return 'unknown';
}

export async function enforceEnrichmentLimits(request: Request): Promise<Response | null> {
  const now = Date.now();
  // Prune stale buckets periodically to keep memory bounded in long-lived Node runtimes.
  if (buckets.size > 500) {
    for (const [key, entry] of buckets.entries()) {
      if (entry.resetAt <= now) buckets.delete(key);
    }
  }
  const ip = resolveClientIp(request);
  const denied = () =>
    Response.json(
      { error: 'Too many URL enrichment requests. Try again shortly.' },
      { status: 429, headers: { 'Retry-After': '60', 'Cache-Control': 'no-store' } }
    );
  if (!consumeBucket(`ip:${ip}`, PER_IP_LIMIT, now)) return denied();
  if (!consumeBucket('global', GLOBAL_LIMIT, now)) return denied();
  return null;
}
