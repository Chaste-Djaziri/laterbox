import test from 'node:test';
import assert from 'node:assert/strict';
import { GET } from './route';
import { resetSystemStatusCacheForTests } from '@/lib/platform/system-status';

test('system-status never returns operational when Better Stack token is missing or upstream fails', async () => {
  const env = process.env as Record<string, string | undefined>;
  const prevToken = env.BETTERSTACK_UPTIME_TOKEN;
  const prevAlt1 = env.BETTER_STACK_API_TOKEN;
  const prevAlt2 = env.BETTERSTACK_API_TOKEN;
  const originalFetch = globalThis.fetch;

  delete env.BETTERSTACK_UPTIME_TOKEN;
  delete env.BETTER_STACK_API_TOKEN;
  delete env.BETTERSTACK_API_TOKEN;
  resetSystemStatusCacheForTests();

  try {
    const missingRes = await GET();
    assert.equal(missingRes.status, 503);
    assert.equal(missingRes.headers.get('Cache-Control'), 'no-store');
    assert.equal(((await missingRes.json()) as { status: string }).status, 'unknown');

    env.BETTERSTACK_UPTIME_TOKEN = 'test-betterstack-token';
    globalThis.fetch = async () => new Response('down', { status: 502 });
    const upstreamFail = await GET();
    assert.equal(upstreamFail.status, 503);
    assert.equal(((await upstreamFail.json()) as { status: string }).status, 'unknown');

    let calls = 0;
    globalThis.fetch = async () => {
      calls++;
      return Response.json({ data: [{ id: '1', attributes: { status: 'up', paused: false } }] });
    };
    const [r1, r2] = await Promise.all([GET(), GET()]);
    assert.equal(r1.status, 200);
    assert.equal(r2.status, 200);
    assert.equal(calls, 1);
  } finally {
    resetSystemStatusCacheForTests();
    globalThis.fetch = originalFetch;
    if (prevToken === undefined) delete env.BETTERSTACK_UPTIME_TOKEN; else env.BETTERSTACK_UPTIME_TOKEN = prevToken;
    if (prevAlt1 === undefined) delete env.BETTER_STACK_API_TOKEN; else env.BETTER_STACK_API_TOKEN = prevAlt1;
    if (prevAlt2 === undefined) delete env.BETTERSTACK_API_TOKEN; else env.BETTERSTACK_API_TOKEN = prevAlt2;
  }
});
