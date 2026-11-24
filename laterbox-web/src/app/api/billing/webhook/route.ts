import { readBoundedText, RequestBodyError } from '@/lib/security/bounded-json';
import { NextResponse } from 'next/server';
import { processPaddleWebhook } from '@/lib/billing/process-webhook';

export const dynamic = 'force-dynamic';

class WebhookAuthError extends Error {}
class WebhookConfigError extends Error {}

function parseSignature(header: string) {
  const values = header.split(';').map((part) => part.split('='));
  return {
    timestamp: values.find(([key]) => key === 'ts')?.[1] ?? '',
    signatures: values.filter(([key]) => key === 'h1').map(([, value]) => value),
  };
}

function constantTimeEqual(left: string, right: string) {
  if (left.length !== right.length) return false;
  let difference = 0;
  for (let index = 0; index < left.length; index += 1) {
    difference |= left.charCodeAt(index) ^ right.charCodeAt(index);
  }
  return difference === 0;
}

async function sign(secret: string, payload: string) {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const bytes = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payload)));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

async function verify(rawBody: string, signatureHeader: string) {
  const secret = process.env.NEXT_PUBLIC_PADDLE_ENV === 'production'
    ? process.env.PADDLE_NOTIFICATION_WEBHOOK_SECRET_PROD ||
      process.env.PADDLE_NOTIFICATION_WEBHOOK_SECRET
    : process.env.PADDLE_NOTIFICATION_WEBHOOK_SECRET;
  if (!secret) throw new WebhookConfigError('Paddle webhook secret is not configured.');
  const { timestamp, signatures } = parseSignature(signatureHeader);
  const timestampSeconds = Number(timestamp);
  if (!timestamp || !Number.isFinite(timestampSeconds) || signatures.length === 0) {
    throw new WebhookAuthError('Malformed Paddle signature.');
  }
  if (Math.abs(Date.now() / 1000 - timestampSeconds) > 300) {
    throw new WebhookAuthError('Expired Paddle signature.');
  }
  const expected = await sign(secret, `${timestamp}:${rawBody}`);
  if (!signatures.some((candidate) => constantTimeEqual(candidate, expected))) {
    throw new WebhookAuthError('Invalid Paddle signature.');
  }
}

export async function POST(request: Request) {
  let rawBody: string;
  try { rawBody = await readBoundedText(request, 1024 * 1024); }
  catch (error) { return NextResponse.json({ error: 'Invalid webhook body.' }, { status: error instanceof RequestBodyError ? error.status : 400, headers: { 'Cache-Control': 'no-store' } }); }
  const signature = request.headers.get('paddle-signature') ?? '';
  if (!rawBody || !signature) {
    return NextResponse.json({ error: 'Missing signature or body.' }, { status: 400, headers: { 'Cache-Control': 'no-store' } });
  }

  try {
    await verify(rawBody, signature);
  } catch (error) {
    if (error instanceof WebhookConfigError) {
      return NextResponse.json({ error: 'Webhook not configured.' }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
    }
    if (error instanceof WebhookAuthError) {
      return NextResponse.json({ error: 'Invalid Paddle webhook signature.' }, { status: 401, headers: { 'Cache-Control': 'no-store' } });
    }
    console.error('[billing] Paddle webhook verification failed', error);
    return NextResponse.json({ error: 'Webhook verification failed.' }, { status: 500, headers: { 'Cache-Control': 'no-store' } });
  }

  let parsed: Parameters<typeof processPaddleWebhook>[0];
  try {
    parsed = JSON.parse(rawBody);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return NextResponse.json({ error: 'Invalid webhook payload.' }, { status: 400, headers: { 'Cache-Control': 'no-store' } });
    }
  } catch {
    return NextResponse.json({ error: 'Invalid webhook JSON.' }, { status: 400, headers: { 'Cache-Control': 'no-store' } });
  }

  try {
    await processPaddleWebhook(parsed);
    return NextResponse.json({ received: true }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('[billing] Paddle webhook failed', error);
    return NextResponse.json({ error: 'Webhook processing failed.' }, { status: 500, headers: { 'Cache-Control': 'no-store' } });
  }
}
