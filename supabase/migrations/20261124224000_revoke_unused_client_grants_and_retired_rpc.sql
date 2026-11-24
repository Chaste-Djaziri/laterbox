-- Defense-in-depth grant tightening:
-- 1. Remove unused anon/authenticated table grants on internal notification outbox tables.
-- 2. Revoke anon table access on billing tables whose RLS policies invoke current_account_id().
-- 3. Narrow current_account_id() to authenticated + service_role and retire client access to delete_user_account().
revoke all on public.notification_events, public.notification_deliveries from public, anon, authenticated;
revoke all on public.billing_customers, public.billing_entitlement_grants, public.billing_subscriptions from anon;
revoke execute on function public.current_account_id() from public, anon;
grant execute on function public.current_account_id() to authenticated, service_role;
revoke execute on function public.delete_user_account() from public, anon, authenticated;
grant execute on function public.delete_user_account() to service_role;
