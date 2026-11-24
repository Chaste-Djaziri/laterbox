create table public.remote_ai_usage (
  user_id uuid not null references auth.users(id) on delete cascade primary key,
  attempts timestamptz[] not null default '{}'
);
alter table public.remote_ai_usage enable row level security;
revoke all on public.remote_ai_usage from public, anon, authenticated;
grant select, insert, update on public.remote_ai_usage to service_role;

create function public.consume_remote_ai_quota(target_user_id uuid)
returns integer language plpgsql security invoker set search_path = '' as $$
declare
  t timestamptz;
  recent timestamptz[];
  delay_seconds integer;
begin
  if target_user_id is null then raise exception 'Missing user'; end if;
  insert into public.remote_ai_usage(user_id) values (target_user_id)
    on conflict (user_id) do nothing;
  select attempts into recent from public.remote_ai_usage
    where user_id = target_user_id for update;
  t := clock_timestamp();
  select coalesce(array_agg(a order by a), '{}'::timestamptz[]) into recent
    from unnest(recent) a where a > t - interval '30 days';
  select coalesce(max(wait_seconds), 0) into delay_seconds from (
    select ceil(extract(epoch from min(a) + interval '1 minute' - t))::integer as wait_seconds
      from unnest(recent) a where a > t - interval '1 minute' having count(*) >= 10
    union all
    select ceil(extract(epoch from min(a) + interval '1 day' - t))::integer
      from unnest(recent) a where a > t - interval '1 day' having count(*) >= 100
    union all
    select ceil(extract(epoch from min(a) + interval '30 days' - t))::integer
      from unnest(recent) a having count(*) >= 1500
  ) limits;
  if delay_seconds > 0 then return delay_seconds; end if;
  update public.remote_ai_usage set attempts = array_append(recent,t) where user_id = target_user_id;
  return 0;
end $$;
revoke all on function public.consume_remote_ai_quota(uuid) from public, anon, authenticated;
grant execute on function public.consume_remote_ai_quota(uuid) to service_role;

