import test from 'node:test';
import assert from 'node:assert/strict';
import { GET, POST } from './route';

test('legacy digest endpoint cannot send mail or invoke external services', async () => {
  const original = globalThis.fetch;
  let networkCalls = 0;
  globalThis.fetch = async () => { networkCalls++; throw new Error('Unexpected network call'); };
  try {
    for (const authorization of ['', 'Bearer test-token']) {
      const response = await POST(new Request('https://laterbox.dev/api/emails/unseen-digest', {
        method: 'POST',
        headers: authorization ? { Authorization: authorization } : {},
        body: JSON.stringify({ to: 'recipient@example.com', subject: 'Injected', apiKey: 'untrusted', items: [{ id: 'test' }] }),
      }));
      assert.equal(response.status, 405);
      assert.equal(response.headers.get('Allow'), 'GET');
    }
    assert.equal(networkCalls, 0);
  } finally { globalThis.fetch = original; }
});

test('legacy digest GET is a static sandboxed preview', async () => {
  const original = globalThis.fetch;
  let networkCalls = 0;
  globalThis.fetch = async () => { networkCalls++; throw new Error('Unexpected network call'); };
  try {
    const response = await GET();
    assert.equal(response.status, 200);
    assert.match(response.headers.get('Content-Security-Policy') || '', /sandbox/);
    assert.equal(response.headers.get('X-Content-Type-Options'), 'nosniff');
    assert.match(await response.text(), /LaterBox/i);
    assert.equal(networkCalls, 0);
  } finally { globalThis.fetch = original; }
});
