import test from 'node:test';
import assert from 'node:assert/strict';
import { checkEnrichmentLimits } from './enrichment-rate-limit';

const request = (headers: Record<string, string> = {}) => new Request('https://laterbox.dev/api/enrich', { method: 'POST', headers });

test('public enrichment rate limits fail closed and do not trust arbitrary forwarding headers', async () => {
  const ipKeys: string[] = [];
  const locationKeys: string[] = [];
  const bindings = {
    ENRICH_IP_LIMIT: { limit: async ({key}: {key: string}) => { ipKeys.push(key); return { success: true }; } },
    ENRICH_LOCATION_LIMIT: { limit: async ({key}: {key: string}) => { locationKeys.push(key); return { success: true }; } },
  };
  assert.equal((await checkEnrichmentLimits(request(), {}))?.status, 503);
  assert.equal(await checkEnrichmentLimits(request({'x-forwarded-for': '198.51.100.1'}), bindings), null);
  assert.equal(await checkEnrichmentLimits(request({'cf-connecting-ip': '2001:db8::1'}), bindings), null);
  assert.deepEqual(ipKeys, ['unknown', '2001:db8::1']);
  assert.deepEqual(locationKeys, ['all', 'all']);
  const denied = await checkEnrichmentLimits(request(), {
    ...bindings, ENRICH_IP_LIMIT: { limit: async () => ({ success: false }) },
  });
  assert.equal(denied?.status, 429);
  assert.equal(denied?.headers.get('Retry-After'), '60');
  assert.equal((await checkEnrichmentLimits(request(), {
    ...bindings, ENRICH_LOCATION_LIMIT: { limit: async () => ({ success: false }) },
  }))?.status, 429);
  assert.equal((await checkEnrichmentLimits(request(), {
    ...bindings, ENRICH_IP_LIMIT: { limit: async () => { throw new Error('unavailable'); } },
  }))?.status, 503);
});
