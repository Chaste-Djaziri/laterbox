import test from 'node:test';
import assert from 'node:assert/strict';
import { POST } from './route';

const ownerId = '00000000-0000-4000-8000-000000000001';
const secondOwnerId = '00000000-0000-4000-8000-000000000002';
const memberId = '00000000-0000-4000-8000-000000000003';

test('account/delete requires authentication and blocks sole platform owner self-deletion', async () => {
  const prevService = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const originalFetch = globalThis.fetch;
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-key';

  let currentUser = ownerId;
  let ownersList = [{ user_id: ownerId }];
  let deletionStarted = false;

  globalThis.fetch = async (input, init) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    if (url.endsWith('/auth/v1/user')) {
      return Response.json({ id: currentUser });
    }
    if (url.includes('/rest/v1/platform_roles')) {
      return Response.json(ownersList);
    }
    if (url.includes('/rest/v1/account_deletion_jobs')) {
      deletionStarted = true;
      return Response.json(init?.method === 'POST' ? {} : null);
    }
    if (url.includes('/rest/v1/accounts') && init?.method === 'PATCH') {
      return Response.json({});
    }
    if (url.includes('/functions/v1/attachment-storage')) {
      return Response.json({ deleted: true });
    }
    if (url.includes('/rest/v1/rpc/delete_account_data')) {
      return Response.json(null);
    }
    if (url.includes('/auth/v1/admin/users/')) {
      return Response.json({});
    }
    if (url.includes('/rest/v1/accounts') && init?.method === 'DELETE') {
      return Response.json({});
    }
    throw new Error(`Unexpected fetch: ${init?.method ?? 'GET'} ${url}`);
  };

  try {
    const unauth = await POST(new Request('https://app.laterbox.dev/api/account/delete', { method: 'POST' }));
    assert.equal(unauth.status, 401);

    // Sole owner is blocked before any deletion job starts
    const soleOwnerRes = await POST(new Request('https://app.laterbox.dev/api/account/delete', {
      method: 'POST',
      headers: { Authorization: 'Bearer owner-token' },
    }));
    assert.equal(soleOwnerRes.status, 409);
    assert.equal(deletionStarted, false);
    assert.equal(soleOwnerRes.headers.get('Cache-Control'), 'private, no-store');

    // Ordinary member can delete their account
    currentUser = memberId;
    ownersList = [{ user_id: ownerId }, { user_id: secondOwnerId }];
    const memberRes = await POST(new Request('https://app.laterbox.dev/api/account/delete', {
      method: 'POST',
      headers: { Authorization: 'Bearer member-token' },
    }));
    assert.equal(memberRes.status, 200);
    assert.equal(deletionStarted, true);
  } finally {
    globalThis.fetch = originalFetch;
    if (prevService === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    else process.env.SUPABASE_SERVICE_ROLE_KEY = prevService;
  }
});
