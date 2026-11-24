import test from 'node:test';
import assert from 'node:assert/strict';
import type { NextRequest } from 'next/server';
import { POST } from './route';

test('ai/organize uses header API key, tolerates malformed URLs, and filters hallucinated item IDs', async () => {
  const prevService = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const prevApiKey = process.env.GEMINI_API_KEY;
  const prevOps = process.env.PLATFORM_OPERATIONS_ENFORCED;
  const originalFetch = globalThis.fetch;

  process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-key';
  process.env.GEMINI_API_KEY = 'test-gemini-key';
  process.env.PLATFORM_OPERATIONS_ENFORCED = 'false';

  let seenApiKeyHeader = '';
  let seenUrl = '';
  globalThis.fetch = async (input, init) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    if (url.includes('/auth/v1/user')) {
      return Response.json({ id: '00000000-0000-4000-8000-000000000002', aud: 'authenticated' });
    }
    if (url.includes('/rpc/has_pro_entitlement')) return Response.json(true);
    if (url.includes('/rpc/consume_remote_ai_quota')) return Response.json(0);
    if (url.includes('generativelanguage.googleapis.com')) {
      seenUrl = url;
      seenApiKeyHeader = new Headers(init?.headers).get('x-goog-api-key') ?? '';
      return Response.json({
        candidates: [{
          content: {
            parts: [{
              text: JSON.stringify({
                summary: 'Organized 1 item.',
                suggestions: [
                  {
                    itemId: 'real-1',
                    tags: ['#dev'],
                    collection: 'Engineering',
                    nextStep: 'Read spec',
                    recommendedSchedule: 'today',
                    reasoning: 'Relevant technical note.',
                  },
                  {
                    itemId: 'injected-id',
                    tags: ['#evil'],
                    collection: 'Other',
                    nextStep: 'Ignore',
                    recommendedSchedule: 'today',
                    reasoning: 'Should be filtered out.',
                  },
                ],
              }),
            }],
          },
        }],
      });
    }
    throw new Error(`Unexpected fetch: ${url}`);
  };

  try {
    const req = new Request('https://laterbox.dev/api/ai/organize', {
      method: 'POST',
      headers: { Authorization: 'Bearer test-token' },
      body: JSON.stringify({
        items: [{ id: 'real-1', title: 'Spec', url: 'not a valid url:///' }],
        existingCollections: ['Engineering'],
      }),
    });
    const res = await POST(req as NextRequest);
    assert.equal(res.status, 200);
    assert.equal(seenUrl.includes('key='), false);
    assert.equal(seenApiKeyHeader, 'test-gemini-key');
    const json = (await res.json()) as { suggestions: Array<{ itemId: string }> };
    assert.deepEqual(json.suggestions.map((s) => s.itemId), ['real-1']);
  } finally {
    globalThis.fetch = originalFetch;
    if (prevService === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY; else process.env.SUPABASE_SERVICE_ROLE_KEY = prevService;
    if (prevApiKey === undefined) delete process.env.GEMINI_API_KEY; else process.env.GEMINI_API_KEY = prevApiKey;
    if (prevOps === undefined) delete process.env.PLATFORM_OPERATIONS_ENFORCED; else process.env.PLATFORM_OPERATIONS_ENFORCED = prevOps;
  }
});
