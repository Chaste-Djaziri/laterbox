import test from 'node:test';
import assert from 'node:assert/strict';
import { fetchPublicText, isPublicAddress, parsePublicUrl, UnsafeUrlError } from './public-fetch';

test('isPublicAddress and parsePublicUrl reject private, special-use, credentialed, and non-standard port URLs', () => {
  for (const addr of [
    '0.0.0.0', '10.0.0.1', '127.0.0.1', '100.64.0.1', '169.254.169.254',
    '172.16.0.1', '192.168.1.1', '198.18.0.1', '203.0.113.5', '224.0.0.1',
    '::1', 'fe80::1', 'fc00::1', '::ffff:127.0.0.1', '2001:db8::1', '3fff::1',
  ]) {
    assert.equal(isPublicAddress(addr), false, `Expected non-public IP rejected: ${addr}`);
  }
  assert.equal(isPublicAddress('93.184.216.34'), true);
  assert.equal(isPublicAddress('2606:2800:220:1:248:1893:25c8:1946'), true);

  for (const raw of [
    'file:///etc/passwd',
    'javascript:alert(1)',
    'http://localhost/test',
    'https://localhost./test',
    'https://internal.local/test',
    'https://metadata.google.internal/computeMetadata/v1/',
    'https://user:pass@example.com/',
    'https://example.com:8443/',
    'http://127.0.0.1/',
    'http://[::ffff:7f00:1]/',
  ]) {
    assert.throws(() => parsePublicUrl(raw), UnsafeUrlError, `Expected UnsafeUrlError for ${raw}`);
  }
});

test('fetchPublicText fails closed outside Cloudflare Workers runtime', async () => {
  const g = globalThis as { WebSocketPair?: unknown };
  const prev = g.WebSocketPair;
  delete g.WebSocketPair;
  try {
    await assert.rejects(
      () => fetchPublicText('https://93.184.216.34/', {
        signal: AbortSignal.timeout(2000),
        maxBytes: 4096,
        contentType: /text\/html/i,
      }),
      /Public-only egress runtime required/,
    );
  } finally {
    if (prev !== undefined) g.WebSocketPair = prev;
  }
});

test('fetchPublicText revalidates redirects, caps hop count, and bounds response bytes and timeouts', async () => {
  const g = globalThis as { WebSocketPair?: unknown };
  const prevWs = g.WebSocketPair;
  const origFetch = globalThis.fetch;
  g.WebSocketPair = function FakeWebSocketPair() {};

  try {
    // 1. Unsafe redirect target blocked before second hop
    let fetchCalls = 0;
    globalThis.fetch = async () => {
      fetchCalls += 1;
      return new Response(null, { status: 302, headers: { location: 'http://169.254.169.254/latest' } });
    };
    await assert.rejects(
      () => fetchPublicText('https://93.184.216.34/start', {
        signal: AbortSignal.timeout(2000),
        maxBytes: 4096,
        contentType: /text\/html/i,
      }),
      UnsafeUrlError,
    );
    assert.equal(fetchCalls, 1);

    // 2. Too many redirects blocked at hop 5
    globalThis.fetch = async () => new Response(null, { status: 302, headers: { location: 'https://93.184.216.34/next' } });
    await assert.rejects(
      () => fetchPublicText('https://93.184.216.34/start', {
        signal: AbortSignal.timeout(2000),
        maxBytes: 4096,
        contentType: /text\/html/i,
      }),
      UnsafeUrlError,
    );

    // 3. Oversized streaming body rejected
    globalThis.fetch = async () => new Response('x'.repeat(5000), {
      status: 200,
      headers: { 'content-type': 'text/html' },
    });
    await assert.rejects(
      () => fetchPublicText('https://93.184.216.34/big', {
        signal: AbortSignal.timeout(2000),
        maxBytes: 1024,
        contentType: /text\/html/i,
      }),
      /Response too large/,
    );

    // 4. Aborted deadline rejected
    const aborted = AbortSignal.abort();
    await assert.rejects(
      () => fetchPublicText('https://93.184.216.34/slow', {
        signal: aborted,
        maxBytes: 1024,
        contentType: /text\/html/i,
      }),
    );
  } finally {
    globalThis.fetch = origFetch;
    if (prevWs === undefined) delete g.WebSocketPair;
    else g.WebSocketPair = prevWs;
  }
});
