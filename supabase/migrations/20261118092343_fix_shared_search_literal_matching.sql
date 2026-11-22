-- Correct substring matching: avoid invalid SQL ESCAPE literal with backslashes.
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
      or position(q.text in lower(s.search_text)) > 0
      or extensions.similarity(lower(s.search_text),q.text) >= 0.15)
  order by score desc, s.updated_at desc
  limit greatest(1,least(coalesce(p_limit,75),150));
$$;
revoke all on function public.search_saved_items(text,integer) from public, anon;
grant execute on function public.search_saved_items(text,integer) to authenticated;
