-- Server-only access to Resend stored encrypted in Supabase Vault.
create or replace function public.get_unseen_email_resend_key()
returns text language plpgsql security definer
set search_path = public, vault, pg_temp
as $$
declare v_key text;
begin
  if current_setting('request.jwt.claim.role',true) is distinct from 'service_role' then
    raise exception 'Restricted to service role';
  end if;
  select decrypted_secret into v_key
  from vault.decrypted_secrets
  where name='laterbox_unseen_email_resend_key'
  limit 1;
  return v_key;
end;
$$;
revoke all on function public.get_unseen_email_resend_key() from public, anon, authenticated;
grant execute on function public.get_unseen_email_resend_key() to service_role;
