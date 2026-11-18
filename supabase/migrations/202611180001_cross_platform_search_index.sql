-- Laterbox shared, account-scoped search index (server-generated, no client embeddings).
create extension if not exists pg_trgm with schema extensions;

create table if not exists public.item_search_index (
  item_id uuid primary key references public.items(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  search_text text not null default '',
  search_vector tsvector generated always as (to_tsvector('simple'::regconfig, search_text)) stored,
  updated_at timestamptz not null default now()
);
create index if not exists item_search_index_user_idx on public.item_search_index(user_id);
create index if not exists item_search_index_tsv_idx on public.item_search_index using gin(search_vector);
create index if not exists item_search_index_trgm_idx on public.item_search_index using gin(search_text extensions.gin_trgm_ops);
alter table public.item_search_index enable row level security;
create policy "Search only own items" on public.item_search_index
  for select to authenticated using (user_id = (select auth.uid()));
grant select on public.item_search_index to authenticated;

-- Internal refresh is callable by triggers only, never by public API clients.
create or replace function public.rebuild_item_search_index(p_item_id uuid)
returns void language plpgsql security definer
set search_path = public, extensions, pg_temp
as $$
declare v_item public.items%rowtype;
begin
  select * into v_item from public.items where id=p_item_id;
  if not found or v_item.deleted_at is not null or v_item.status = 'deleted' then
    delete from public.item_search_index where item_id=p_item_id;
    return;
  end if;
  insert into public.item_search_index(item_id,user_id,search_text,updated_at)
  select v_item.id, v_item.user_id,
    left(concat_ws(' ',
      v_item.title, v_item.url, v_item.text_content, v_item.type,
      m.title, m.description, m.domain, m.site_name, m.content_type,
      n.content, c.markdown, c.author,
      (select string_agg(a.original_file_name,' ') from public.attachments a
        where a.item_id=v_item.id and a.deleted_at is null)
    ), 32000), now()
  from (select 1) seed
  left join public.item_metadata m on m.item_id=v_item.id
  left join public.item_notes n on n.item_id=v_item.id and n.deleted_at is null
  left join public.item_content c on c.item_id=v_item.id
  on conflict (item_id) do update
    set user_id=excluded.user_id,search_text=excluded.search_text,updated_at=now();
end; $$;
revoke all on function public.rebuild_item_search_index(uuid) from public, anon, authenticated;

create or replace function public.refresh_item_search_index_trigger()
returns trigger language plpgsql security definer
set search_path = public, extensions, pg_temp
as $$
begin
  perform public.rebuild_item_search_index(
    case when TG_OP='DELETE' then OLD.item_id else NEW.item_id end
  );
  return null;
end; $$;
revoke all on function public.refresh_item_search_index_trigger() from public, anon, authenticated;

create or replace function public.refresh_main_item_search_index_trigger()
returns trigger language plpgsql security definer
set search_path = public, extensions, pg_temp
as $$
begin
  perform public.rebuild_item_search_index(
    case when TG_OP='DELETE' then OLD.id else NEW.id end
  );
  return null;
end; $$;
revoke all on function public.refresh_main_item_search_index_trigger() from public, anon, authenticated;

create trigger items_search_refresh after insert or update or delete on public.items
for each row execute function public.refresh_main_item_search_index_trigger();
create trigger metadata_search_refresh after insert or update or delete on public.item_metadata
for each row execute function public.refresh_item_search_index_trigger();
create trigger notes_search_refresh after insert or update or delete on public.item_notes
for each row execute function public.refresh_item_search_index_trigger();
create trigger content_search_refresh after insert or update or delete on public.item_content
for each row execute function public.refresh_item_search_index_trigger();
create trigger attachments_search_refresh after insert or update or delete on public.attachments
for each row execute function public.refresh_item_search_index_trigger();

-- Authenticated callers get only their own matching item IDs, with ranking.
create or replace function public.search_saved_items(p_query text, p_limit integer default 75)
returns table(item_id uuid, score real)
language sql stable security invoker
set search_path = public, extensions, pg_temp
as $$
  with q as (
    select lower(trim(left(coalesce(p_query,''),200))) as text,
      websearch_to_tsquery('simple'::regconfig, left(coalesce(p_query,''),200)) as ts
  )
  select s.item_id,
    (case when s.search_vector @@ q.ts then 8.0 + ts_rank(s.search_vector,q.ts) * 4 else 0 end
      + case when position(q.text in lower(s.search_text)) > 0 then 5.0 else 0 end
      + extensions.similarity(lower(s.search_text),q.text) * 3.0)::real as score
  from public.item_search_index s cross join q
  where s.user_id = (select auth.uid())
    and q.text <> ''
    and (s.search_vector @@ q.ts
      or lower(s.search_text) like '%' || replace(replace(q.text,'%','\\%'),'_','\\_') || '%' escape '\\'
      or extensions.similarity(lower(s.search_text),q.text) >= 0.15)
  order by score desc, s.updated_at desc
  limit greatest(1,least(coalesce(p_limit,75),150));
$$;
revoke all on function public.search_saved_items(text,integer) from public, anon;
grant execute on function public.search_saved_items(text,integer) to authenticated;

-- Backfill existing records; metadata/notes/content are indexed centrally.
select public.rebuild_item_search_index(id) from public.items;
