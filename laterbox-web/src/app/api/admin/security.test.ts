import test from 'node:test';
import assert from 'node:assert/strict';
import Module from 'node:module';
import { fileURLToPath } from 'node:url';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';

const ownerId = '00000000-0000-4000-8000-000000000001';
const memberId = '00000000-0000-4000-8000-000000000002';

async function loadAdminRoutes() {
  const mod = Module as unknown as { _resolveFilename: (request: string, ...rest: unknown[]) => string };
  const origResolve = mod._resolveFilename;
  // Node 22's loader hooks can interpret a substituted node: builtin as a
  // file path. Resolve a real test-only CommonJS fixture instead, leaving
  // the production server-only import and all authorization checks intact.
  const serverOnlyStub = fileURLToPath(new URL('./server-only.test-stub.cjs', import.meta.url));
  mod._resolveFilename = function (request: string, ...rest: unknown[]) {
    if (request === 'server-only') return origResolve.call(this, serverOnlyStub, ...rest);
    return origResolve.call(this, request, ...rest);
  };
  try {
    const [{ GET: dashboardGet, PATCH: dashboardPatch }, { GET: operationsGet, PATCH: operationsPatch }, { DELETE: userDelete }] =
      await Promise.all([
        import('./dashboard/route'),
        import('./operations/route'),
        import('./users/[id]/route'),
      ]);
    return { dashboardGet, dashboardPatch, operationsGet, operationsPatch, userDelete };
  } finally {
    mod._resolveFilename = origResolve;
  }
}

test('admin routes deny non-admin hosts (404), unauthenticated callers (401), and ordinary users (403)', async () => {
  const { dashboardGet, dashboardPatch, operationsGet, operationsPatch, userDelete } = await loadAdminRoutes();
  const prevService = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const originalFetch = globalThis.fetch;
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-key';

  globalThis.fetch = async (input) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    if (url.endsWith('/auth/v1/user')) {
      return Response.json({ id: memberId, aud: 'authenticated' });
    }
    if (url.includes('/rest/v1/platform_roles')) {
      return Response.json(null);
    }
    if (url.includes('/rest/v1/affiliate_profiles')) {
      return Response.json(null);
    }
    throw new Error(`Unexpected fetch: ${url}`);
  };

  try {
    // Non-admin host returns 404
    const wrongHost = await dashboardGet(new Request('https://app.laterbox.dev/api/admin/dashboard'));
    assert.equal(wrongHost.status, 404);

    // Unauthenticated returns 401
    const unauthOps = await operationsGet(new Request('https://admin.laterbox.dev/api/admin/operations'));
    assert.equal(unauthOps.status, 401);

    // Ordinary user returns 403 across all admin routes
    const authHeader = { Authorization: 'Bearer member-token' };
    assert.equal((await dashboardGet(new Request('https://admin.laterbox.dev/api/admin/dashboard', { headers: authHeader }))).status, 403);
    assert.equal((await dashboardPatch(new Request('https://admin.laterbox.dev/api/admin/dashboard', {
      method: 'PATCH', headers: authHeader, body: JSON.stringify({ action: 'role', userId: ownerId, role: 'admin' }),
    }))).status, 403);
    assert.equal((await operationsGet(new Request('https://admin.laterbox.dev/api/admin/operations', { headers: authHeader }))).status, 403);
    assert.equal((await operationsPatch(new Request('https://admin.laterbox.dev/api/admin/operations', {
      method: 'PATCH', headers: authHeader, body: JSON.stringify({ action: 'feature', feature: 'ai', enabled: false }),
    }))).status, 403);
    assert.equal((await userDelete(
      new Request(`https://admin.laterbox.dev/api/admin/users/${ownerId}`, {
        method: 'DELETE', headers: authHeader, body: JSON.stringify({ confirmEmail: 'a@b.com', reason: 'test reason here' }),
      }),
      { params: Promise.resolve({ id: ownerId }) },
    )).status, 403);
  } finally {
    globalThis.fetch = originalFetch;
    if (prevService === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    else process.env.SUPABASE_SERVICE_ROLE_KEY = prevService;
  }
});

test('admin_set_platform_role updates roles and writes audit rows atomically', async () => {
  const db = new PGlite();
  try {
    await db.exec(`
      create role anon;
      create role authenticated;
      create role service_role bypassrls;
      create schema auth;
      create table auth.users (id uuid primary key, email text, email_confirmed_at timestamptz);
      create table public.affiliate_profiles (user_id uuid primary key, verified_whop_user_id text);
      insert into auth.users values
        ('${ownerId}', 'owner@example.com', now()),
        ('${memberId}', 'member@example.com', now());
    `);
    await db.exec(await readFile(new URL('../../../../../supabase/migrations/20261110160253_platform_roles_admin.sql', import.meta.url), 'utf8'));
    await db.exec(await readFile(new URL('../../../../../supabase/migrations/20261124220500_transactional_admin_role_audit.sql', import.meta.url), 'utf8'));

    for (const role of ['anon', 'authenticated']) {
      await db.exec(`set role ${role}`);
      await assert.rejects(
        db.query(`select public.admin_set_platform_role('${ownerId}'::uuid, '${memberId}'::uuid, 'admin')`),
        /permission denied/,
      );
      await db.exec('reset role');
    }

    await db.query(`insert into public.platform_roles (user_id, role, granted_by) values ('${ownerId}', 'owner', '${ownerId}')`);
    await db.exec('set role service_role');

    // Grant admin and verify single atomic audit row
    await db.query(`select public.admin_set_platform_role('${ownerId}'::uuid, '${memberId}'::uuid, 'admin')`);
    await db.exec('reset role');
    const roleRows = await db.query<{ role: string }>(`select role from public.platform_roles where user_id = '${memberId}'`);
    assert.equal(roleRows.rows[0]?.role, 'admin');
    const audit1 = await db.query<{ previous_role: string | null; next_role: string | null }>(
      `select previous_role, next_role from public.platform_role_audit where target_user_id = '${memberId}'`,
    );
    assert.deepEqual(audit1.rows, [{ previous_role: null, next_role: 'admin' }]);

    await db.exec('set role service_role');
    // A service-side call must still identify a real owner, including after
    // the actor's staff role has changed.
    const otherId = '00000000-0000-4000-8000-000000000003';
    await db.exec('reset role');
    await db.query("insert into auth.users values ($1,'other@example.com',now())",[otherId]);
    await db.exec('set role service_role');
    await assert.rejects(
      db.query('select public.admin_set_platform_role($1::uuid,$2::uuid,$3)',[memberId,otherId,'admin']),
      /Actor must be a platform owner/,
    );
    await assert.rejects(
      db.query('select public.admin_set_platform_role($1::uuid,$2::uuid,$3)',[ownerId,otherId,null]),
      /Invalid target role/,
    );
    // Self-demotion and modifying an owner are blocked
    await assert.rejects(
      db.query(`select public.admin_set_platform_role('${ownerId}'::uuid, '${ownerId}'::uuid, 'member')`),
      /Cannot change your own platform role/,
    );
    await assert.rejects(
      db.query(`select public.admin_set_platform_role('${memberId}'::uuid, '${ownerId}'::uuid, 'member')`),
      /Owner roles require verified recovery/,
    );
  } finally {
    await db.close();
  }
});
