import test from 'node:test';
import assert from 'node:assert/strict';
import { POST as enroll } from './route';
import { GET as checkCode, PATCH as updateCode } from './code/route';
import { POST as validateTrial } from './validate/route';

test('earn mutation endpoints reject oversized bodies with 413 and GET code avoids profile writes', async () => {
  const saved = { ...process.env };
  const originalFetch = globalThis.fetch;
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-key';

  let sawProfileWrite = false;
  globalThis.fetch = async (input, init) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    if (url.endsWith('/auth/v1/user')) {
      return Response.json({ id: '00000000-0000-4000-8000-000000000001' });
    }
    if (url.includes('/rpc/ensure_laterbox_referral')) {
      sawProfileWrite = true;
      return Response.json(null);
    }
    if (url.includes('/affiliate_profiles')) {
      return Response.json(null);
    }
    throw new Error(`Unexpected fetch ${init?.method ?? 'GET'} ${url}`);
  };

  try {
    const bigBody = JSON.stringify({ padding: 'x'.repeat(5000) });
    const headers = { Authorization: 'Bearer test-token' };

    assert.equal((await enroll(new Request('https://app.laterbox.dev/api/earn', { method: 'POST', headers, body: bigBody }))).status, 413);
    assert.equal((await updateCode(new Request('https://app.laterbox.dev/api/earn/code', { method: 'PATCH', headers, body: bigBody }))).status, 413);
    assert.equal((await validateTrial(new Request('https://app.laterbox.dev/api/earn/validate', { method: 'POST', headers, body: bigBody }))).status, 413);

    const codeCheck = await checkCode(new Request('https://app.laterbox.dev/api/earn/code?code=my_custom_code', { headers }));
    assert.equal(codeCheck.status, 200);
    assert.equal(sawProfileWrite, false);
  } finally {
    globalThis.fetch = originalFetch;
    for (const key of Object.keys(process.env)) if (!(key in saved)) delete process.env[key];
    Object.assign(process.env, saved);
  }
});
