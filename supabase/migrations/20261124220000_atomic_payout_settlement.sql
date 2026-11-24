-- Atomic payout finalization so payout status and linked commissions never diverge.
create or replace function public.affiliate_finalize_payout(
  target_payout_id uuid,
  target_status text,
  provider_transfer_id text default null,
  failure_reason text default null
) returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  payout_row public.affiliate_payouts%rowtype;
  now_ts timestamptz := now();
begin
  if target_payout_id is null or target_status not in ('paid', 'failed') then
    raise exception 'Invalid payout finalization parameters';
  end if;

  select * into payout_row
    from public.affiliate_payouts
    where id = target_payout_id and status = 'processing'
    for update;
  if not found then
    return false;
  end if;

  if target_status = 'paid' then
    update public.affiliate_payouts
      set status = 'paid',
          paid_at = now_ts,
          whop_transfer_id = coalesce(provider_transfer_id, whop_transfer_id),
          failure_message = null
      where id = target_payout_id and status = 'processing';
    update public.affiliate_commissions
      set status = 'paid',
          paid_at = now_ts
      where payout_id = target_payout_id and status = 'processing';
    return true;
  end if;

  update public.affiliate_payouts
    set status = 'failed',
        failure_message = left(coalesce(nullif(trim(failure_reason), ''), 'Whop declined the balance transfer.'), 250)
    where id = target_payout_id and status = 'processing';
  update public.affiliate_commissions
    set status = 'available',
        payout_id = null
    where payout_id = target_payout_id and status = 'processing';
  return true;
end;
$$;

revoke all on function public.affiliate_finalize_payout(uuid, text, text, text) from public, anon, authenticated;
grant execute on function public.affiliate_finalize_payout(uuid, text, text, text) to service_role;
