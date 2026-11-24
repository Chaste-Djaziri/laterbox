-- Transactional role mutation + audit trail for LaterBox platform administration.
create or replace function public.admin_set_platform_role(
  actor_id uuid,
  target_id uuid,
  new_role text
) returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  prev_role text;
begin
  if actor_id is null or target_id is null then
    raise exception 'Missing actor or target user';
  end if;
  if actor_id = target_id then
    raise exception 'Cannot change your own platform role';
  end if;
  if new_role is null or new_role not in ('member', 'support', 'analyst', 'admin') then
    raise exception 'Invalid target role';
  end if;

  -- Serialize changes to a target even when a role row does not exist.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(target_id::text, 820615));
  select role into prev_role
    from public.platform_roles
    where user_id = target_id
    for update;

  if prev_role = 'owner' then
    raise exception 'Owner roles require verified recovery';
  end if;

  -- Recheck the actual actor at mutation time, not only in the HTTP handler.
  perform 1 from public.platform_roles where user_id = actor_id and role = 'owner' for share;
  if not found then
    raise exception 'Actor must be a platform owner' using errcode = '42501';
  end if;

  if new_role = 'member' then
    delete from public.platform_roles where user_id = target_id and role <> 'owner';
  else
    insert into public.platform_roles as existing (user_id, role, granted_by, updated_at)
      values (target_id, new_role, actor_id, now())
      on conflict (user_id) do update
        set role = excluded.role,
            granted_by = excluded.granted_by,
            updated_at = excluded.updated_at
        where existing.role <> 'owner';
    if not found then raise exception 'Owner roles require verified recovery'; end if;
  end if;

  insert into public.platform_role_audit (actor_user_id, target_user_id, previous_role, next_role)
    values (actor_id, target_id, prev_role, case when new_role = 'member' then null else new_role end);
end;
$$;

revoke all on function public.admin_set_platform_role(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.admin_set_platform_role(uuid, uuid, text) to service_role;
