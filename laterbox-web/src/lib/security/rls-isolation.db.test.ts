import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';

const accountA = '00000000-0000-4000-8000-0000000000a1';
const accountB = '00000000-0000-4000-8000-0000000000b2';
const itemA = '11111111-1111-4111-8111-1111111111a1';
const itemA2 = '11111111-1111-4111-8111-1111111111a2';
const colA = '22222222-2222-4222-8222-2222222222a1';
const attA = '33333333-3333-4333-8333-3333333333a1';
const instA = '44444444-4444-4444-8444-4444444444a1';
const refA = '55555555-5555-4555-8555-5555555555a1';

async function readMigration(name: string) {
  return await readFile(new URL(`../../../../supabase/migrations/${name}`, import.meta.url), 'utf8');
}

test('cross-account RLS isolation, notification ownership, and grant tightening hold across tables and RPCs', async () => {
  const db = new PGlite();
  try {
    await db.exec(`
      create role anon;
      create role authenticated;
      create role service_role bypassrls;
      alter default privileges in schema public grant select, insert, update, delete on tables to anon, authenticated;
      create schema if not exists auth;
      create schema if not exists extensions;
      create table auth.users (
        id uuid primary key,
        email text,
        raw_user_meta_data jsonb default '{}'::jsonb,
        created_at timestamptz default now()
      );
      create or replace function auth.uid() returns uuid language sql stable as $$
        select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
      $$;
      create or replace function auth.role() returns text language sql stable as $$
        select coalesce(nullif(current_setting('request.jwt.claim.role', true), ''), current_user::text)
      $$;
      create or replace function auth.jwt() returns jsonb language sql stable as $$
        select jsonb_build_object(
          'sub', current_setting('request.jwt.claim.sub', true),
          'iss', coalesce(nullif(current_setting('request.jwt.claim.iss', true), ''), 'https://ltjisrgldssqskcylcbj.supabase.co/auth/v1')
        )
      $$;
      insert into auth.users (id, email) values
        ('${accountA}', 'a@example.com'),
        ('${accountB}', 'b@example.com');
    `);

    await db.exec(await readMigration('202608190001_create_items.sql'));
    await db.exec(await readMigration('202608190002_create_item_metadata.sql'));
    await db.exec(await readMigration('202608190003_add_item_status_and_collections.sql'));
    await db.exec(await readMigration('202608190004_add_collection_sync.sql'));
    await db.exec(await readMigration('202608190005_add_item_notes.sql'));
    await db.exec(await readMigration('202608200001_create_attachments.sql'));
    await db.exec(await readMigration('202608200002_fix_attachment_parent_rls.sql'));
    await db.exec(await readMigration('202609100001_create_billing_entitlements.sql'));
    await db.exec(await readMigration('202609100002_gate_cloud_data_with_pro.sql'));
    await db.exec(await readMigration('202609100003_allow_service_entitlement_checks.sql'));
    await db.exec(await readMigration('202609100004_add_entitlement_phase_timing.sql'));
    await db.exec(await readMigration('202609160001_add_item_return_schedule.sql'));
    await db.exec(await readMigration('202609190001_inbox_notifications.sql'));
    await db.exec(await readMigration('202610100002_shared_auth_accounts.sql'));
    await db.exec(await readMigration('202610100004_account_lifecycle.sql'));
    await db.exec(await readMigration('202610120001_apple_subscription_sync.sql'));
    await db.exec(await readMigration('20261017230000_permanent_item_deletion.sql'));
    await db.exec(await readMigration('20261017230100_permanent_deletion_receipts.sql'));
    await db.exec(await readMigration('202611080001_whop_storage_plans.sql'));
    await db.exec(await readMigration('202611080002_free_sync_and_storage_enforcement.sql'));
    await db.exec(await readMigration('20261109213329_pause_writes_when_storage_full.sql'));
    await db.exec(await readMigration('20261109214000_earn_affiliates.sql'));
    await db.exec(await readMigration('20261109214118_everyone_referral_recurring.sql'));
    await db.exec(await readMigration('20261124184435_remote_ai_quota.sql'));
    await db.exec(`
      drop function if exists public.register_notification_installation(uuid, text, text, text, jsonb, boolean, boolean, boolean, text);
      create or replace function public.wake_on_inbox_arrival() returns trigger language plpgsql as $$ begin return new; end $$;
      create or replace function public.register_notification_installation(
        uuid, text, text, text default null, jsonb default null, boolean default false, boolean default true, boolean default true
      ) returns void language sql as $$ select null::void $$;
    `);
    await db.exec(await readMigration('20261124195910_restrict_privileged_rpc_and_installation_ownership.sql'));
    await db.exec(await readMigration('20261124224000_revoke_unused_client_grants_and_retired_rpc.sql'));

    // Seed Account A data + active Pro grants for A and B
    await db.exec(`
      select set_config('request.jwt.claim.role', 'service_role', false);
      insert into public.items (id, user_id, url, title, type, status, created_at, updated_at)
      values
        ('${itemA}', '${accountA}', 'https://example.com/a', 'Secret A', 'link', 'inbox', now(), now()),
        ('${itemA2}', '${accountA}', 'https://example.com/a2', 'Secret A2', 'link', 'inbox', now(), now());
      insert into public.item_metadata (item_id, user_id, domain, title, status, created_at, updated_at)
      values ('${itemA}', '${accountA}', 'example.com', 'Secret Meta A', 'enriched', now(), now());
      insert into public.item_notes (item_id, user_id, content, created_at, updated_at)
      values ('${itemA}', '${accountA}', 'Private note A', now(), now());
      insert into public.collections (id, user_id, name, created_at, updated_at)
      values ('${colA}', '${accountA}', 'Vault A', now(), now());
      insert into public.collection_items (collection_id, item_id, user_id, created_at)
      values ('${colA}', '${itemA}', '${accountA}', now());
      insert into public.attachments (id, item_id, user_id, original_file_name, file_extension, mime_type, byte_size, sha256, r2_object_key, created_at, updated_at)
      values ('${attA}', '${itemA}', '${accountA}', 'doc.pdf', 'pdf', 'application/pdf', 1024, repeat('a', 64), 'users/${accountA}/attachments/${attA}/original.pdf', now(), now());
      insert into public.billing_customers (provider, customer_id, user_id)
      values ('whop', 'cust_a', '${accountA}');
      insert into public.billing_subscriptions (provider, subscription_id, customer_id, user_id, status, occurred_at, current_period_ends_at)
      values ('whop', 'sub_a', 'cust_a', '${accountA}', 'active', now(), now() + interval '30 days');
      insert into public.billing_entitlement_grants (user_id, reason, starts_at, expires_at)
      values ('${accountB}', 'test_pro', now() - interval '1 hour', now() + interval '1 day')
      on conflict (user_id, reason) do nothing;
      insert into public.affiliate_profiles (user_id, referral_code, role, commission_bps, verified_whop_user_id, age_confirmed_at)
      values ('${accountA}', 'account_a_code', 'plus_partner', 1000, 'user_whop_a', now())
      on conflict (user_id) do update set
        referral_code = excluded.referral_code,
        role = excluded.role,
        commission_bps = excluded.commission_bps,
        verified_whop_user_id = excluded.verified_whop_user_id,
        age_confirmed_at = excluded.age_confirmed_at;
      insert into public.affiliate_referrals (id, affiliate_user_id, buyer_user_id, first_payment_id)
      values ('${refA}', '${accountA}', '${accountB}', 'pay_a1');
      insert into public.affiliate_commissions (referral_id, affiliate_user_id, payment_id, net_amount_cents, commission_cents, commission_bps, status, hold_until)
      values ('${refA}', '${accountA}', 'pay_a1', 1000, 100, 1000, 'pending', now() + interval '30 days');
    `);

    const setSession = async (role: 'anon' | 'authenticated', sub = '') => {
      await db.exec('reset role');
      await db.query(`select set_config('request.jwt.claim.sub', $1, false), set_config('request.jwt.claim.role', $2, false)`, [sub, role]);
      await db.exec(`set role ${role}`);
    };

    // 1. Account A registers a notification installation
    await setSession('authenticated', accountA);
    await db.query(`select public.register_notification_installation($1::uuid, 'ios'::text, 'apns'::text, 'tok_a'::text, null::jsonb, true, true, true)`, [instA]);
    assert.equal((await db.query(`select id from public.items`)).rows.length, 2);

    // 2. Account B cannot read, mutate, or hijack Account A's records
    await setSession('authenticated', accountB);
    for (const table of [
      'items', 'item_metadata', 'item_notes', 'collections', 'collection_items',
      'attachments', 'billing_customers', 'billing_subscriptions',
      'affiliate_profiles', 'affiliate_commissions', 'notification_installations',
    ]) {
      const rows = (await db.query<{ user_id?: string }>(`select * from public.${table}`)).rows;
      if (table === 'affiliate_profiles') {
        assert.equal(
          rows.filter((row) => row.user_id !== accountB).length,
          0,
          'Account B must not see Account A rows in affiliate_profiles',
        );
      } else {
        assert.equal(rows.length, 0, `Account B must see 0 rows in ${table}`);
      }
    }

    // Account B cannot update or delete Account A's item/collection/attachment
    const upd = await db.query(`update public.items set title = 'pwned' where id = '${itemA}' returning id`);
    assert.equal(upd.rows.length, 0);
    const del = await db.query(`delete from public.collections where id = '${colA}' returning id`);
    assert.equal(del.rows.length, 0);

    // Account B cannot attach metadata, a note, or a file to Account A's items
    await assert.rejects(
      db.query(`insert into public.item_metadata (item_id, user_id, domain, title, status, created_at, updated_at) values ('${itemA2}', '${accountB}', 'evil.test', 'hijack', 'enriched', now(), now())`),
      /row-level security policy/,
    );
    await assert.rejects(
      db.query(`insert into public.item_notes (item_id, user_id, content, created_at, updated_at) values ('${itemA2}', '${accountB}', 'hijack', now(), now())`),
      /row-level security policy/,
    );
    await assert.rejects(
      db.query(`insert into public.attachments (id, item_id, user_id, original_file_name, file_extension, mime_type, byte_size, sha256, r2_object_key, created_at, updated_at) values (gen_random_uuid(), '${itemA}', '${accountB}', 'x.pdf', 'pdf', 'application/pdf', 10, repeat('b', 64), 'users/${accountB}/x.pdf', now(), now())`),
      /row-level security policy|Cloud file upload must be verified before publication/,
    );

    // Account B cannot hijack Account A's notification installation or submit oversized payloads
    await assert.rejects(
      db.query(`select public.register_notification_installation($1::uuid, 'ios'::text, 'apns'::text, 'tok_b'::text, null::jsonb, true, true, true)`, [instA]),
      /Installation belongs to another account/,
    );
    await assert.rejects(
      db.query(`select public.register_notification_installation(gen_random_uuid(), 'ios'::text, 'apns'::text, repeat('x', 4097)::text, null::jsonb, true, true, true)`),
      /Invalid notification installation/,
    );

    // Client roles cannot access internal outbox tables or retired delete_user_account RPC
    await assert.rejects(db.query(`select * from public.notification_events`), /permission denied/);
    await assert.rejects(db.query(`select * from public.notification_deliveries`), /permission denied/);
    await assert.rejects(db.query(`select public.delete_user_account()`), /permission denied/);

    // 3. Anonymous callers are denied across protected tables and RPCs
    await setSession('anon');
    await assert.rejects(db.query(`select * from public.billing_subscriptions`), /permission denied/);
    await assert.rejects(db.query(`select public.current_account_id()`), /permission denied/);
    await assert.rejects(db.query(`select public.delete_user_account()`), /permission denied/);

    // 4. Parallel quota consumption respects exact 10-per-minute cap
    await db.exec('reset role');
    await db.exec('set role service_role');
    const results = await Promise.all(
      Array.from({ length: 12 }, () => db.query<{ d: number }>(`select public.consume_remote_ai_quota('${accountA}'::uuid) as d`)),
    );
    const delays = results.map((r) => r.rows[0].d);
    assert.equal(delays.filter((d) => d === 0).length, 10);
    assert.equal(delays.filter((d) => d > 0).length, 2);
  } finally {
    await db.close();
  }
});
