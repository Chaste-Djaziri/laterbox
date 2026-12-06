// Mock both external providers and the Worker rate-limit context. No real emails/accounts.
import test from 'node:test';
import assert from 'node:assert/strict';
import { POST } from './route';

test('LaterBox OTP delivery routes login, signup and resend through Resend without leaking the code', async (t) => {
  const mockEnv = { NEXT_PUBLIC_SUPABASE_URL: 'https://test-project.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'test-service-role', RESEND_API_KEY: 're_test_key' };
  const oldEnv = Object.fromEntries(Object.keys(mockEnv).map(k => [k, process.env[k]]));
  Object.assign(process.env, mockEnv);
  const oldFetch = globalThis.fetch;
  const symbol = Symbol.for('__cloudflare-context__');
  const global = globalThis as unknown as Record<symbol, unknown>;
  const oldContext = global[symbol];
  let allow = true;
  const limiter = { limit: async () => ({ success: allow }) };
  global[symbol] = { env: { AUTH_OTP_IP_LIMIT: limiter, AUTH_OTP_EMAIL_LIMIT: limiter } };
  let account: { id: string; email: string; email_confirmed_at?: string } | null = null;
  let generateType = '';
  let sendCount = 0;
  let generated = 0;
  let deliveryFails = false;
  const email = 'reader@example.invalid';
  const otp = '12345678';
  const json = (body: unknown, status = 200) => Response.json(body, { status });
  globalThis.fetch = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    if (url.pathname === '/auth/v1/admin/users') return json({ users: account ? [account] : [] });
    if (url.pathname === '/auth/v1/admin/generate_link') {
      const body = JSON.parse(String(init?.body));
      generateType = body.type;
      generated++;
      account ??= { id: 'fixture-user', email };
      return json({ ...account, aud: 'authenticated', role: 'authenticated', created_at: '2026-01-01T00:00:00Z', email_otp: otp, action_link: 'https://example.invalid/verify', hashed_token: 'fixture-hash', verification_type: body.type, redirect_to: 'https://app.laterbox.dev/inbox' });
    }
    if (url.hostname === 'api.resend.com' && url.pathname === '/emails') {
      sendCount++;
      const body = JSON.parse(String(init?.body));
      assert.ok(!body.subject.includes(otp));
      assert.equal(body.from, 'LaterBox <noreply@auth.laterbox.dev>');
      assert.ok(body.text.includes('@app.laterbox.dev #'+otp));
      assert.equal(body.subject, generateType === 'signup' ? 'Your Verification Code - LaterBox' : 'Your Sign-In Code - LaterBox');
      assert.ok(body.html.includes(otp));
      return deliveryFails ? json({ message: 'provider error' }, 502) : json({ id: 'fixture-message' });
    }
    throw new Error('Unexpected external request: '+url.pathname);
  };
  t.after(() => {
    globalThis.fetch = oldFetch;
    if (oldContext === undefined) delete global[symbol]; else global[symbol] = oldContext;
    for (const [k,v] of Object.entries(oldEnv)) if (v === undefined) delete process.env[k]; else process.env[k] = v;
  });
  const call = (mode: string, password?: string) => POST(new Request('https://app.laterbox.dev/api/auth/otp', { method: 'POST', headers: { 'Content-Type': 'application/json', 'cf-connecting-ip': '192.0.2.1' }, body: JSON.stringify({ email, mode, ...(password ? { password } : {}) }) }));
  let response = await call('login');
  assert.equal(response.status, 404);
  assert.equal(((await response.json()) as { code?: string }).code, 'user_not_found');
  assert.equal(generated, 0);
  response = await call('signup', 'TestPassword123!');
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { success: true, requiresConfirmation: true, userId: 'fixture-user' });
  assert.equal(generateType, 'signup');
  response = await call('resend_signup');
  assert.equal(response.status, 200);
  assert.equal(generateType, 'signup');
  account = { id: 'fixture-user', email, email_confirmed_at: '2026-01-01T00:00:00Z' };
  response = await call('signup', 'TestPassword123!');
  assert.equal(response.status, 409);
  response = await call('resend_signup');
  assert.equal(response.status, 409);
  response = await call('login');
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { success: true });
  assert.equal(generateType, 'magiclink');
  assert.equal(sendCount, 3);
  assert.equal(generated, 3);
  deliveryFails = true;
  assert.equal((await call('login')).status, 502);
  allow = false;
  assert.equal((await call('login')).status, 429);
  assert.equal(generated, 4);
  delete global[symbol];
  assert.equal((await call('login')).status, 503);
  assert.equal(generated, 4);
});
