// laterbox-web/laterbox-dashboard/src/lib/security/enrichment-rate-limit.ts
import { isIP } from 'node:net';

type RateLimiter = { limit(input: { key: string }): Promise<{ success: boolean }> };
export type EnrichmentLimitBindings = { ENRICH_IP_LIMIT?: RateLimiter; ENRICH_LOCATION_LIMIT?: RateLimiter };

export async function checkEnrichmentLimits(request: Request, bindings: EnrichmentLimitBindings): Promise<Response | null> {
  const unavailable = () => Response.json({ error: 'URL enrichment is temporarily unavailable.' }, {
    status: 503, headers: { 'Cache-Control': 'no-store' },
  });
  // Only trust the Cloudflare-supplied header when the Worker bindings exist.
  // Missing IPs share one bucket rather than allowing caller-supplied identities.
  if (!bindings.ENRICH_IP_LIMIT || !bindings.ENRICH_LOCATION_LIMIT) return unavailable();
  const rawIp = request.headers.get('cf-connecting-ip') || '';
  const ip = isIP(rawIp) ? rawIp.toLowerCase() : 'unknown';
  const denied = () => Response.json({ error: 'Too many URL enrichment requests. Try again shortly.' }, {
    status: 429, headers: { 'Retry-After': '60', 'Cache-Control': 'no-store' },
  });
  try {
    if (!(await bindings.ENRICH_IP_LIMIT.limit({ key: ip })).success) return denied();
    if (!(await bindings.ENRICH_LOCATION_LIMIT.limit({ key: 'all' })).success) return denied();
    return null;
  } catch { return unavailable(); }
}

export async function enforceEnrichmentLimits(request: Request): Promise<Response | null> {
  try {
    const { getCloudflareContext } = await import('@opennextjs/cloudflare');
    const context = getCloudflareContext();
    return await checkEnrichmentLimits(request, context.env as EnrichmentLimitBindings);
  } catch { return await checkEnrichmentLimits(request, {}); }
}
