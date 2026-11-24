import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { POST as settle } from '../../app/api/earn/settle/route';

const affiliate = '00000000-0000-4000-8000-000000000010';
const buyer1 = '00000000-0000-4000-8000-000000000011';
const buyer2 = '00000000-0000-4000-8000-000000000012';
const ref1 = '00000000-0000-4000-8000-000000000101';
const ref2 = '00000000-0000-4000-8000-000000000102';

test('affiliate_finalize_payout transitions payouts and commissions atomically and blocks client roles', async () => {
  const db = new PGlite();
  try {
    await db.exec(`
      create role anon;
      create role authenticated;
      create role service_role bypassrls;
      create schema auth;
      create table auth.users (id uuid primary key);
      create or replace function auth.uid() returns uuid language sql stable as $$ select null::uuid $$;
      create table public.billing_checkout_intents (id uuid primary key);
      insert into auth.users values ('${affiliate}'), ('${buyer1}'), ('${buyer2}');
    `);
    await db.exec(await readFile(new URL('../../../../supabase/migrations/20261109214000_earn_affiliates.sql', import.meta.url), 'utf8'));
    await db.exec(await readFile(new URL('../../../../supabase/migrations/20261124220000_atomic_payout_settlement.sql', import.meta.url), 'utf8'));

    for (const role of ['anon', 'authenticated']) {
      await db.exec(`set role ${role}`);
      await assert.rejects(
        db.query(`select public.affiliate_finalize_payout('${ref1}'::uuid, 'paid', 'ctt_1', null)`),
        /permission denied/,
      );
      await db.exec('reset role');
    }

    await db.exec('set role service_role');
    await db.exec(`
      insert into public.affiliate_profiles (user_id, referral_code, role, commission_bps, verified_whop_user_id, age_confirmed_at)
      values ('${affiliate}', 'test_partner_code', 'plus_partner', 1000, 'user_whop_1', now());
      insert into public.affiliate_referrals (id, affiliate_user_id, buyer_user_id, first_payment_id)
      values ('${ref1}', '${affiliate}', '${buyer1}', 'pay_1'),
             ('${ref2}', '${affiliate}', '${buyer2}', 'pay_2');
      insert into public.affiliate_commissions (referral_id, affiliate_user_id, payment_id, net_amount_cents, commission_cents, commission_bps, status, hold_until)
      values ('${ref1}', '${affiliate}', 'pay_1', 10000, 1000, 1000, 'available', now() - interval '1 day');
    `);

    const payoutId = (await db.query<{ id: string }>(
      `select public.affiliate_claim_payout('${affiliate}'::uuid, 1000) as id`,
    )).rows[0].id;
    assert.ok(payoutId);

    // Finalizing as failed releases commissions back to available
    const failedOk = (await db.query<{ ok: boolean }>(
      `select public.affiliate_finalize_payout($1::uuid, 'failed', 'ctt_fail', 'Declined') as ok`,
      [payoutId],
    )).rows[0].ok;
    assert.equal(failedOk, true);
    assert.equal(
      (await db.query<{ ok: boolean }>(`select public.affiliate_finalize_payout($1::uuid, 'paid', 'ctt_2', null) as ok`, [payoutId])).rows[0].ok,
      false,
      'already finalized payout cannot be finalized twice',
    );
    const afterFailComm = await db.query<{ status: string; payout_id: string | null }>(
      `select status, payout_id from public.affiliate_commissions where payment_id = 'pay_1'`,
    );
    assert.equal(afterFailComm.rows[0].status, 'available');
    assert.equal(afterFailComm.rows[0].payout_id, null);

    // Clear the failed payout row (simulating admin review) and test 'paid' finalization
    await db.query(`delete from public.affiliate_payouts where id = $1::uuid`, [payoutId]);
    const payoutId2 = (await db.query<{ id: string }>(
      `select public.affiliate_claim_payout('${affiliate}'::uuid, 1000) as id`,
    )).rows[0].id;
    assert.ok(payoutId2);

    const paidOk = (await db.query<{ ok: boolean }>(
      `select public.affiliate_finalize_payout($1::uuid, 'paid', 'ctt_success', null) as ok`,
      [payoutId2],
    )).rows[0].ok;
    assert.equal(paidOk, true);
    const afterPaidPayout = await db.query<{ status: string; whop_transfer_id: string }>(
      `select status, whop_transfer_id from public.affiliate_payouts where id = $1::uuid`,
      [payoutId2],
    );
    assert.equal(afterPaidPayout.rows[0].status, 'paid');
    assert.equal(afterPaidPayout.rows[0].whop_transfer_id, 'ctt_success');
    const afterPaidComm = await db.query<{ status: string }>(
      `select status from public.affiliate_commissions where payment_id = 'pay_1'`,
    );
    assert.equal(afterPaidComm.rows[0].status, 'paid');
  } finally {
    await db.close();
  }
});

test('earn/settle enforces secret auth and rejects unauthenticated invocations', async () => {
  const prevSecret = process.env.EARN_CRON_SECRET;
  process.env.EARN_CRON_SECRET = 'cron-secret-with-at-least-24-chars';
  try {
    const unauthorized = await settle(new Request('https://app.laterbox.dev/api/earn/settle', {
      method: 'POST',
      headers: { 'x-earn-cron-secret': 'wrong-secret' },
    }));
    assert.equal(unauthorized.status, 401);
    assert.equal(unauthorized.headers.get('Cache-Control'), 'no-store');
  } finally {
    if (prevSecret === undefined) delete process.env.EARN_CRON_SECRET;
    else process.env.EARN_CRON_SECRET = prevSecret;
  }
});
