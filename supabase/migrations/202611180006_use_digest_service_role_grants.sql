-- The service_role DB grants are the authorization boundary.
-- New Supabase secret API keys need not populate the legacy JWT GUC.
do $$
declare p regprocedure; definition text;
begin
  foreach p in array array[
    'public.get_unseen_email_resend_key()'::regprocedure,
    'public.claim_unseen_email_digests()'::regprocedure,
    'public.complete_unseen_email_digest(uuid,boolean,text)'::regprocedure
  ] loop
    definition := pg_get_functiondef(p);
    definition := replace(definition,
      E'  if current_setting(''request.jwt.claim.role'',true) is distinct from ''service_role'' then\n    raise exception ''Restricted to service role'';\n  end if;\n',
      '');
    execute definition;
  end loop;
end $$;
revoke all on function public.get_unseen_email_resend_key() from public, anon, authenticated;
revoke all on function public.claim_unseen_email_digests() from public, anon, authenticated;
revoke all on function public.complete_unseen_email_digest(uuid,boolean,text) from public, anon, authenticated;
grant execute on function public.get_unseen_email_resend_key() to service_role;
grant execute on function public.claim_unseen_email_digests() to service_role;
grant execute on function public.complete_unseen_email_digest(uuid,boolean,text) to service_role;
