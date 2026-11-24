import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';

const user = '00000000-0000-4000-8000-000000000001';
const other = '00000000-0000-4000-8000-000000000002';

test('remote AI quota enforces rolling limits, expiry, account separation and role permissions', async () => {
  const db = new PGlite();
  try {
    await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
      create schema auth; create table auth.users(id uuid primary key);
      insert into auth.users values ('${user}'), ('${other}');`);
    await db.exec(await readFile(new URL('../../../../supabase/migrations/20261124184435_remote_ai_quota.sql', import.meta.url), 'utf8'));
    const consume = async (id: string) => (await db.query<{ delay: number }>(
      'select public.consume_remote_ai_quota($1::uuid) as delay', [id],
    )).rows[0].delay;
    for (const role of ['anon','authenticated']) {
      await db.exec('set role ' + role);
      await assert.rejects(consume(user), /permission denied/);
      await assert.rejects(db.query('select * from public.remote_ai_usage'), /permission denied/);
      await db.exec('reset role');
    }
    await db.exec('set role service_role');
    for (let i = 0; i < 10; i++) assert.equal(await consume(user), 0);
    assert.ok(await consume(user) > 0, 'minute limit');
    assert.equal(await consume(other), 0, 'independent account');
    const count = async () => (await db.query<{ n: number }>('select cardinality(attempts) as n from public.remote_ai_usage where user_id=$1::uuid',[user])).rows[0].n;
    assert.equal(await count(), 10, 'rejected attempts do not consume quota');
    await db.query("update public.remote_ai_usage set attempts=array(select now()-interval '2 minutes' from generate_series(1,100)) where user_id=$1::uuid",[user]);
    assert.ok(await consume(user) > 0, 'daily limit');
    await db.query("update public.remote_ai_usage set attempts=array(select now()-interval '2 days' from generate_series(1,1500)) where user_id=$1::uuid",[user]);
    assert.ok(await consume(user) > 0, '30-day limit');
    await db.query("update public.remote_ai_usage set attempts=array(select now()-interval '31 days' from generate_series(1,1500)) where user_id=$1::uuid",[user]);
    assert.equal(await consume(user), 0, 'expired attempts no longer count');
    assert.equal(await count(), 1, 'expired history pruned');
    await db.exec('reset role');
    await db.query('delete from auth.users where id=$1::uuid',[user]);
    assert.equal((await db.query('select user_id from public.remote_ai_usage where user_id=$1::uuid',[user])).rows.length,0,'account deletion cascades');
  } finally {
    await db.close();
  }
});
