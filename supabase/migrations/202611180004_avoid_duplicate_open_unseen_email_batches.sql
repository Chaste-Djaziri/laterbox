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
revoke all on function public.claim_unseen_email_digests() from public, anon, authenticated;
grant execute on function public.claim_unseen_email_digests() to service_role;