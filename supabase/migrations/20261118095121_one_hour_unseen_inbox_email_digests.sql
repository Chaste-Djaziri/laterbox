-- One-hour unread Inbox email digests, with durable per-arrival deduplication.
-- Existing old Inbox items are not automatically emailed on rollout.
create table if not exists public.inbox_email_digest_config (
  id boolean primary key default true check (id),
  enabled_since timestamptz not null default now()
);
insert into public.inbox_email_digest_config(id) values (true) on conflict do nothing;
alter table public.inbox_email_digest_config enable row level security;
revoke all on public.inbox_email_digest_config from public, anon, authenticated;

create table if not exists public.inbox_email_digest_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  enabled boolean not null default true,
  updated_at timestamptz not null default now()
);
alter table public.inbox_email_digest_preferences enable row level security;
create policy "Users read own digest preferences" on public.inbox_email_digest_preferences
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Users insert own digest preferences" on public.inbox_email_digest_preferences
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Users update own digest preferences" on public.inbox_email_digest_preferences
  for update to authenticated using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
grant select, insert, update on public.inbox_email_digest_preferences to authenticated;

create table if not exists public.inbox_email_digest_batches (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  state text not null default 'pending' check(state in ('pending','sending','sent')),
  created_at timestamptz not null default now(),
  next_attempt_at timestamptz not null default now(),
  leased_until timestamptz,
  attempts int not null default 0,
  sent_at timestamptz,
  provider_id text
);
create index if not exists inbox_email_digest_batches_ready_idx on public.inbox_email_digest_batches(state,next_attempt_at);
create unique index if not exists inbox_email_digest_one_open_batch_idx
  on public.inbox_email_digest_batches(user_id) where state in ('pending','sending');
alter table public.inbox_email_digest_batches enable row level security;
revoke all on public.inbox_email_digest_batches from public, anon, authenticated;

create table if not exists public.inbox_email_digest_items (
  item_id uuid not null references public.items(id) on delete cascade,
  arrival_at timestamptz not null,
  batch_id uuid not null references public.inbox_email_digest_batches(id) on delete cascade,
  primary key(item_id,arrival_at)
);
create index if not exists inbox_email_digest_items_batch_idx on public.inbox_email_digest_items(batch_id);
alter table public.inbox_email_digest_items enable row level security;
revoke all on public.inbox_email_digest_items from public, anon, authenticated;

-- Called only using service-role credentials from the existing notification dispatcher.
-- Each batch is immutable: new arrivals are held until the preceding batch is sent.
create or replace function public.claim_unseen_email_digests()
returns jsonb
language plpgsql security definer
set search_path = public, auth, pg_temp
as $$
declare
  v_user record;
  v_batch_id uuid;
  v_payload jsonb := '[]'::jsonb;
  v_items jsonb;
  v_now timestamptz := now();
  v_cutoff timestamptz;
begin
  if current_setting('request.jwt.claim.role',true) is distinct from 'service_role' then
    raise exception 'Restricted to service role';
  end if;
  if not pg_try_advisory_xact_lock(867530923) then return '[]'::jsonb; end if;
  select enabled_since into v_cutoff from public.inbox_email_digest_config where id=true;

  update public.inbox_email_digest_batches
    set state='pending',leased_until=null,
        next_attempt_at=v_now
    where state='sending' and leased_until<v_now;

  for v_user in
    select u.id as user_id, u.email
    from auth.users u
    left join public.inbox_email_digest_preferences p on p.user_id=u.id
    where u.email is not null and u.email_confirmed_at is not null
      and coalesce(p.enabled,true)
      and (
        exists (
          select 1 from public.inbox_email_digest_batches b
          where b.user_id=u.id and b.state='pending' and b.next_attempt_at <= v_now
        )
        or exists (
          select 1 from public.items i
          left join public.item_metadata m on m.item_id=i.id
          where i.user_id=u.id and i.deleted_at is null
            and ((i.status='inbox') or (i.status='deferred' and i.return_at<=v_now))
            and coalesce(m.structured_data->>'seen','false') <> 'true'
            and (case
              when i.return_at is not null then i.return_at
              else coalesce(i.inbox_entered_at,i.created_at)
            end) >= v_cutoff
            and (case
              when i.return_at is not null then i.return_at
              else coalesce(i.inbox_entered_at,i.created_at)
            end) <= v_now - interval '1 hour'
            and not exists (
              select 1 from public.inbox_email_digest_items li
              where li.item_id=i.id and li.arrival_at=(
                case when i.return_at is not null then i.return_at
                     else coalesce(i.inbox_entered_at,i.created_at) end
              )
            )
        )
      )
  loop
    select b.id into v_batch_id
      from public.inbox_email_digest_batches b
      where b.user_id=v_user.user_id and b.state='pending'
        and b.next_attempt_at<=v_now
      order by b.created_at limit 1 for update skip locked;

    if v_batch_id is null and not exists(
      select 1 from public.inbox_email_digest_batches b
      where b.user_id=v_user.user_id and b.state in ('sending','pending')
    ) then
      insert into public.inbox_email_digest_batches(user_id)
        values(v_user.user_id) returning id into v_batch_id;
      insert into public.inbox_email_digest_items(item_id,arrival_at,batch_id)
      select i.id,
        case when i.return_at is not null then i.return_at
             else coalesce(i.inbox_entered_at,i.created_at) end,
        v_batch_id
      from public.items i
      left join public.item_metadata m on m.item_id=i.id
      where i.user_id=v_user.user_id and i.deleted_at is null
        and ((i.status='inbox') or (i.status='deferred' and i.return_at<=v_now))
        and coalesce(m.structured_data->>'seen','false') <> 'true'
        and (case when i.return_at is not null then i.return_at
                  else coalesce(i.inbox_entered_at,i.created_at) end) >= v_cutoff
        and (case when i.return_at is not null then i.return_at
                  else coalesce(i.inbox_entered_at,i.created_at) end) <= v_now - interval '1 hour'
        and not exists (
          select 1 from public.inbox_email_digest_items li
          where li.item_id=i.id and li.arrival_at=(
            case when i.return_at is not null then i.return_at
                 else coalesce(i.inbox_entered_at,i.created_at) end
          )
        )
      order by coalesce(i.return_at,i.inbox_entered_at,i.created_at),i.id
      limit 40 on conflict do nothing;
    end if;

    if v_batch_id is null then continue; end if;
    -- Recheck unread status at send time (and leave already seen items out).
    select coalesce(jsonb_agg(jsonb_build_object(
      'id',i.id,'title',coalesce(m.title,i.title,'Saved item'),
      'url',i.url,'type',i.type,'arrival_at',li.arrival_at,
      'description',coalesce(m.description, left(i.text_content,240))
    ) order by li.arrival_at), '[]'::jsonb)
    into v_items
    from public.inbox_email_digest_items li
    join public.items i on i.id=li.item_id
    left join public.item_metadata m on m.item_id=i.id
    where li.batch_id=v_batch_id and i.deleted_at is null
      and ((i.status='inbox') or (i.status='deferred' and i.return_at<=v_now))
      and coalesce(m.structured_data->>'seen','false') <> 'true';

    if jsonb_array_length(v_items)=0 then
      update public.inbox_email_digest_batches
        set state='sent',sent_at=v_now where id=v_batch_id;
      v_batch_id := null;
      continue;
    end if;

    update public.inbox_email_digest_batches
      set state='sending',leased_until=v_now+interval '5 minutes',
          attempts=attempts+1 where id=v_batch_id;
    v_payload := v_payload || jsonb_build_array(jsonb_build_object(
      'id',v_batch_id,'user_id',v_user.user_id,'to',v_user.email,'items',v_items
    ));
    v_batch_id := null;
  end loop;
  return v_payload;
end;
$$;

create or replace function public.complete_unseen_email_digest(
  p_batch_id uuid, p_success boolean, p_provider_id text default null
)
returns void language plpgsql security definer
set search_path = public, pg_temp
as $$
begin
  if current_setting('request.jwt.claim.role',true) is distinct from 'service_role' then
    raise exception 'Restricted to service role';
  end if;
  if p_success then
    update public.inbox_email_digest_batches
      set state='sent',sent_at=now(),leased_until=null,provider_id=p_provider_id
      where id=p_batch_id and state='sending';
  else
    update public.inbox_email_digest_batches
      set state='pending',leased_until=null,
          next_attempt_at=now()+make_interval(mins=>least(60,2^least(attempts,6))::int)
      where id=p_batch_id and state='sending';
  end if;
end;
$$;
revoke all on function public.claim_unseen_email_digests() from public, anon, authenticated;
revoke all on function public.complete_unseen_email_digest(uuid,boolean,text) from public, anon, authenticated;
grant execute on function public.claim_unseen_email_digests() to service_role;
grant execute on function public.complete_unseen_email_digest(uuid,boolean,text) to service_role;
