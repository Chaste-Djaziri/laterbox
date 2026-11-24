import test from 'node:test';
import assert from 'node:assert/strict';
import { enforceRemoteAiQuota } from './remote-ai-quota';
import { readBoundedJson, RequestBodyError } from './bounded-json';
import { POST as ios } from '../../app/api/ai/ios/route';
import { POST as android } from '../../app/api/ai/android/route';
import { POST as search } from '../../app/api/ai/search/route';
import { POST as organize } from '../../app/api/ai/organize/route';
import type { NextRequest } from 'next/server';

test('all remote AI routes deny exhausted quota before provider calls', async () => {
  const original = globalThis.fetch;
  const values = {
    SUPABASE_SERVICE_ROLE_KEY: 'test-service',
    GEMINI_API_KEY: 'test-key',
    IOS_GEMINI_FALLBACK_ENABLED: 'true',
    ANDROID_GEMINI_FALLBACK_ENABLED: 'true',
    ANDROID_GEMINI_MODEL: 'test-model',
    PLATFORM_OPERATIONS_ENFORCED: 'false',
  };
  const previous = Object.fromEntries(Object.keys(values).map(k => [k, process.env[k]]));
  Object.assign(process.env, values);
  let providerCalls = 0, quotaCalls = 0;
  globalThis.fetch = async input => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const json = (value: unknown) => Response.json(value);
    if (url.includes('/auth/v1/user')) return json({id:'00000000-0000-4000-8000-000000000001', aud:'authenticated'});
    if (url.includes('/rpc/has_pro_entitlement')) return json(true);
    if (url.includes('/rpc/consume_remote_ai_quota')) { quotaCalls++; return json(60); }
    providerCalls++;
    throw new Error('Provider must not be contacted');
  };
  try {
    const cases = [
      { name: 'ios', handler: ios, body: { prompt: 'Hello' } },
      { name: 'android', handler: android, body: { prompt: 'Hello' } },
      { name: 'search', handler: search, body: { query: 'Hello' } },
      { name: 'organize', handler: organize, body: { items: [{id:'1', title:'Hello'}] } },
    ];
    for (const c of cases) {
      const req = new Request('https://laterbox.dev/api/ai/' + c.name, { method:'POST', headers: {Authorization:'Bearer test-token'}, body:JSON.stringify(c.body) });
      const res = await c.handler(req as NextRequest);
      assert.equal(res.status,429,c.name);
      assert.equal(res.headers.get('Retry-After'),'60');
    }
    assert.equal(providerCalls,0);
    assert.equal(quotaCalls,4);
  } finally {
    globalThis.fetch = original;
    for (const [key,value] of Object.entries(previous)) { if (value === undefined) delete process.env[key]; else process.env[key] = value; }
  }
});

test('global remote AI circuit breaker denies before database or provider calls', async () => {
  const prevDisabled = process.env.REMOTE_AI_GLOBAL_DISABLED;
  const originalFetch = globalThis.fetch;
  process.env.REMOTE_AI_GLOBAL_DISABLED = 'true';
  globalThis.fetch = async () => { throw new Error('Network must not be used when circuit breaker is open'); };
  try {
    const denied = await enforceRemoteAiQuota('00000000-0000-4000-8000-000000000001');
    assert.equal(denied?.status, 503);
    assert.equal(denied?.headers.get('Cache-Control'), 'no-store');
  } finally {
    globalThis.fetch = originalFetch;
    if (prevDisabled === undefined) delete process.env.REMOTE_AI_GLOBAL_DISABLED;
    else process.env.REMOTE_AI_GLOBAL_DISABLED = prevDisabled;
  }
});

test('quota check fails closed for malformed RPC response', async () => {
  const previous = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const original = globalThis.fetch;
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service';
  globalThis.fetch = async () => Response.json(null);
  try { assert.equal((await enforceRemoteAiQuota('00000000-0000-4000-8000-000000000001'))?.status,503); }
  finally { globalThis.fetch=original; if(previous===undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY; else process.env.SUPABASE_SERVICE_ROLE_KEY=previous; }
});

test('bounded JSON rejects oversized, malformed and non-object bodies', async () => {
  const req = (body:string) => new Request('https://laterbox.dev', {method:'POST',body});
  assert.deepEqual(await readBoundedJson(req('{"x":1}'),20),{x:1});
  await assert.rejects(readBoundedJson(req('{"x":"1234567890"}'),10), (e:unknown) => e instanceof RequestBodyError && e.status===413);
  await assert.rejects(readBoundedJson(req('not-json'),20), (e:unknown) => e instanceof RequestBodyError && e.status===400);
  await assert.rejects(readBoundedJson(req('[]'),20), (e:unknown) => e instanceof RequestBodyError && e.status===400);
});
