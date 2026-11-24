import test from 'node:test';
import assert from 'node:assert/strict';
import { NextRequest } from 'next/server';
import middleware from './middleware';

test('middleware enforces strict origin schemes, Vary header, baseline security headers, and admin host isolation', () => {
  const prevParties = process.env.AUTHORIZED_PARTIES;
  process.env.AUTHORIZED_PARTIES = 'https://app.laterbox.dev';

  try {
    // Plaintext http:// origin must not match https:// allowed origin
    const downgrade = middleware(new NextRequest('https://laterbox.dev/api/health', {
      headers: { host: 'laterbox.dev', origin: 'http://app.laterbox.dev' },
    }));
    assert.equal(downgrade.headers.get('access-control-allow-origin'), null);
    assert.equal(downgrade.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(downgrade.headers.get('x-frame-options'), 'DENY');
    assert.equal(downgrade.headers.get('referrer-policy'), 'strict-origin-when-cross-origin');
    assert.ok(downgrade.headers.get('strict-transport-security')?.includes('max-age=31536000'));

    // Exact HTTPS trusted origin receives CORS headers + Vary: Origin
    const trusted = middleware(new NextRequest('https://laterbox.dev/api/health', {
      method: 'OPTIONS',
      headers: { host: 'laterbox.dev', origin: 'https://app.laterbox.dev' },
    }));
    assert.equal(trusted.status, 204);
    assert.equal(trusted.headers.get('access-control-allow-origin'), 'https://app.laterbox.dev');
    assert.equal(trusted.headers.get('vary'), 'Origin');

    // /admin on non-admin host returns 404
    const nonAdmin = middleware(new NextRequest('https://app.laterbox.dev/admin', {
      headers: { host: 'app.laterbox.dev' },
    }));
    assert.equal(nonAdmin.status, 404);
    assert.equal(nonAdmin.headers.get('x-content-type-options'), 'nosniff');
  } finally {
    if (prevParties === undefined) delete process.env.AUTHORIZED_PARTIES;
    else process.env.AUTHORIZED_PARTIES = prevParties;
  }
});
