import test from 'node:test';
import assert from 'node:assert/strict';
import { GET } from './route';
import { resetPricesCacheForTests } from '@/lib/billing/prices-cache';
import { WHOP_PLAN_KEYS } from '@/lib/billing/whop-prices';
import { planEnvName } from '@/lib/billing/whop';

test('billing/prices caches and singleflights Whop plan lookups', async () => {
  const saved = { ...process.env };
  const originalFetch = globalThis.fetch;
  resetPricesCacheForTests();

  process.env.WHOP_COMPANY_API_KEY = 'whop_test_company_key';
  process.env.WHOP_SANDBOX = 'true';
  const planMeta = new Map<string, number>();
  for (const [i, key] of WHOP_PLAN_KEYS.entries()) {
    const id = `plan_test_${i}`;
    process.env[planEnvName(key)] = id;
    planMeta.set(id, key.endsWith('_year') ? 365 : 30);
  }

  let planCalls = 0;
  globalThis.fetch = async (input) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const match = url.match(/\/plans\/(plan_test_\d+)/);
    if (!match) throw new Error(`Unexpected fetch: ${url}`);
    planCalls++;
    return Response.json({
      id: match[1],
      currency: 'usd',
      plan_type: 'renewal',
      billing_period: planMeta.get(match[1]),
      renewal_price: 4.99,
      initial_price: 4.99,
      trial_period_days: 0,
    });
  };

  try {
    const [r1, r2] = await Promise.all([GET(), GET()]);
    assert.equal(r1.status, 200);
    assert.equal(r2.status, 200);
    assert.equal(planCalls, WHOP_PLAN_KEYS.length);
    const r3 = await GET();
    assert.equal(r3.status, 200);
    assert.equal(planCalls, WHOP_PLAN_KEYS.length);
    assert.ok(r3.headers.get('Cache-Control')?.includes('s-maxage=300'));
  } finally {
    resetPricesCacheForTests();
    globalThis.fetch = originalFetch;
    for (const key of Object.keys(process.env)) if (!(key in saved)) delete process.env[key];
    Object.assign(process.env, saved);
  }
});
