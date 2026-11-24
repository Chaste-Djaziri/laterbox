import test from 'node:test';
import assert from 'node:assert/strict';
import { POST as paddle } from './route';
import { POST as whop } from '../whop/webhook/route';
import { POST as apple } from '../apple/webhook/route';
import { readBoundedText, RequestBodyError } from '@/lib/security/bounded-json';

test('signed webhook handlers reject oversized bodies before provider verification', async () => {
  const prior = process.env.WHOP_WEBHOOK_SECRET;
  process.env.WHOP_WEBHOOK_SECRET = 'test-only-not-a-provider-secret';
  try {
    for (const handler of [paddle, whop, apple]) {
      const response = await handler(new Request('https://laterbox.dev/api/billing/webhook', {
        method: 'POST', body: 'x'.repeat(1024 * 1024 + 1),
      }));
      assert.equal(response.status, 413);
    }
  } finally {
    if (prior === undefined) delete process.env.WHOP_WEBHOOK_SECRET;
    else process.env.WHOP_WEBHOOK_SECRET = prior;
  }
});

test('bounded signed body reading preserves UTF-8 input and limits actual bytes', async () => {
  const value = '{"text":"ä","spaces":  true}';
  const request = (body: string) => new Request('https://laterbox.dev', { method: 'POST', body });
  assert.equal(await readBoundedText(request(value), 1024), value);
  await assert.rejects(readBoundedText(request('ää'), 3), (error: unknown) => error instanceof RequestBodyError && error.status === 413);
});
