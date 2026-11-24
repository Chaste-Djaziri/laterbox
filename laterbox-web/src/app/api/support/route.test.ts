import test from 'node:test';
import assert from 'node:assert/strict';
import { GET } from './route';

test('support ticket lookups cannot bypass authenticated account ownership', async () => {
  const original = globalThis.fetch;
  const previous = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const userId = '00000000-0000-4000-8000-000000000001';
  const ticketId = '00000000-0000-4000-8000-000000000002';
  const queries: URL[] = [];
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-key';
  globalThis.fetch = async input => {
    const url = new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url);
    if (url.pathname.endsWith('/auth/v1/user')) return Response.json({ id: userId, aud: 'authenticated' });
    if (url.pathname.endsWith('/rest/v1/support_requests')) {
      queries.push(url);
      return Response.json([]);
    }
    throw new Error('Unexpected network call');
  };
  try {
    const endpoint = 'https://laterbox.dev/api/support?ids=' + ticketId;
    const signedIn = await GET(new Request(endpoint, {headers: {Authorization:'Bearer test-token'}}));
    assert.equal(signedIn.status, 200);
    assert.equal(queries[0].searchParams.get('or'), '(user_id.eq.' + userId + ',and(user_id.is.null,id.in.(' + ticketId + ')))');
    const guest = await GET(new Request(endpoint));
    assert.equal(guest.status, 200);
    assert.equal(queries[1].searchParams.get('user_id'), 'is.null');
    assert.equal(queries[1].searchParams.get('id'), 'in.(' + ticketId + ')');
  } finally {
    globalThis.fetch = original;
    if (previous === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    else process.env.SUPABASE_SERVICE_ROLE_KEY = previous;
  }
});
