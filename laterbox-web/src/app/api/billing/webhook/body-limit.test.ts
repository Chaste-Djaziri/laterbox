import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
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

test('Paddle webhook distinguishes missing secret (503), invalid signature (401), and invalid JSON (400)', async () => {
  const prevSecret = process.env.PADDLE_NOTIFICATION_WEBHOOK_SECRET;
  const prevProdSecret = process.env.PADDLE_NOTIFICATION_WEBHOOK_SECRET_PROD;
  const prevEnv = process.env.NEXT_PUBLIC_PADDLE_ENV;
  delete process.env.PADDLE_NOTIFICATION_WEBHOOK_SECRET;
  delete process.env.PADDLE_NOTIFICATION_WEBHOOK_SECRET_PROD;
  process.env.NEXT_PUBLIC_PADDLE_ENV = 'sandbox';

  try {
    const missingSecretRes = await paddle(new Request('https://laterbox.dev/api/billing/webhook', {
      method: 'POST',
      headers: { 'paddle-signature': `ts=${Math.floor(Date.now() / 1000)};h1=deadbeef` },
      body: '{"event_id":"evt_1"}',
    }));
    assert.equal(missingSecretRes.status, 503);

    const secret = 'paddle-test-secret-value';
    process.env.PADDLE_NOTIFICATION_WEBHOOK_SECRET = secret;
    const badSigRes = await paddle(new Request('https://laterbox.dev/api/billing/webhook', {
      method: 'POST',
      headers: { 'paddle-signature': `ts=${Math.floor(Date.now() / 1000)};h1=0000` },
      body: '{"event_id":"evt_1"}',
    }));
    assert.equal(badSigRes.status, 401);

    const ts = Math.floor(Date.now() / 1000);
    const badJsonBody = '{not-json';
    const validSig = createHmac('sha256', secret).update(`${ts}:${badJsonBody}`).digest('hex');
    const badJsonRes = await paddle(new Request('https://laterbox.dev/api/billing/webhook', {
      method: 'POST',
      headers: { 'paddle-signature': `ts=${ts};h1=${validSig}` },
      body: badJsonBody,
    }));
    assert.equal(badJsonRes.status, 400);
  } finally {
    if (prevSecret === undefined) delete process.env.PADDLE_NOTIFICATION_WEBHOOK_SECRET; else process.env.PADDLE_NOTIFICATION_WEBHOOK_SECRET = prevSecret;
    if (prevProdSecret === undefined) delete process.env.PADDLE_NOTIFICATION_WEBHOOK_SECRET_PROD; else process.env.PADDLE_NOTIFICATION_WEBHOOK_SECRET_PROD = prevProdSecret;
    if (prevEnv === undefined) delete process.env.NEXT_PUBLIC_PADDLE_ENV; else process.env.NEXT_PUBLIC_PADDLE_ENV = prevEnv;
  }
});
