-- Reduce exposure of privileged internal functions without changing client RLS semantics.
revoke execute on function public.ack_notification_delivery(uuid,uuid,uuid) from public, anon;
revoke execute on function public.claim_notification_deliveries(uuid) from public, anon;
revoke execute on function public.register_notification_installation(uuid,text,text,text,jsonb,boolean,boolean,boolean) from public, anon;
revoke execute on function public.has_pro_entitlement(uuid) from public, anon;
grant execute on function public.ack_notification_delivery(uuid,uuid,uuid), public.claim_notification_deliveries(uuid), public.register_notification_installation(uuid,text,text,text,jsonb,boolean,boolean,boolean), public.has_pro_entitlement(uuid) to authenticated, service_role;

-- Keep trigger execution internal; existing triggers do not require client EXECUTE grants.
revoke execute on function public.block_library_writes_when_storage_full(), public.capture_notification_events(), public.enforce_attachment_storage_quota(), public.enqueue_item_notifications(), public.laterbox_new_user_referral(), public.register_supabase_account(), public.reject_permanently_deleted_item(), public.release_published_storage_reservation(), public.wake_on_inbox_arrival() from public, anon, authenticated;

-- Check installation ownership atomically in the conflicting row, rather than
-- relying on a separate pre-insert existence check that can race.
create or replace function public.register_notification_installation(
  installation_id uuid, device_platform text, delivery_transport text,
  device_token text default null, web_subscription jsonb default null,
  notifications_enabled boolean default false, returns_enabled boolean default true,
  saves_enabled boolean default true
) returns void language plpgsql security definer set search_path = '' as $$
declare
  account uuid := public.current_account_id();
begin
  if account is null or not public.has_pro_entitlement(account) then
    raise exception 'Cloud sync required';
  end if;
  if installation_id is null or device_platform is null or delivery_transport is null
    or coalesce(octet_length(device_token),0)>4096
    or coalesce(octet_length(web_subscription::text),0)>8192 then
    raise exception 'Invalid notification installation';
  end if;
  insert into public.notification_installations as existing(id,user_id,platform,transport,token,subscription,enabled,scheduled_returns,remote_saves)
  values(installation_id,account,device_platform,delivery_transport,device_token,web_subscription,notifications_enabled,returns_enabled,saves_enabled)
  on conflict(id) do update set platform=excluded.platform,transport=excluded.transport,token=excluded.token,
    subscription=excluded.subscription,enabled=excluded.enabled,scheduled_returns=excluded.scheduled_returns,
    remote_saves=excluded.remote_saves,updated_at=now(),
    enabled_at=case when not existing.enabled and excluded.enabled then now() else existing.enabled_at end
  where existing.user_id=excluded.user_id;
  if not found then raise exception 'Installation belongs to another account'; end if;
end $$;

