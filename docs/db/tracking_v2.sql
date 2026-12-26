-- BEE log 計測の見直し（2026-10-29）。Supabase SQL Editor で手動で流す。
-- 既存の track_schema.sql / events_retention_schema.sql / admin_views.sql /
-- tracking_access_lockdown.sql をすべて流したあとに、このファイルを1回流す。何度流しても同じ結果になる。
--
-- 変えること
--   1. record_event に水増し対策を入れる（同じ記録の連続と、1分あたりの上限を DB 側で捨てる）
--   2. filter_apply_stats を、実際に送っている項目に合わせて作り直す
--   3. 検索語の集計ビュー search_keyword_stats を足す
--
-- 注意: このあと admin_views.sql を流し直すと filter_apply_stats が古い定義に戻る。
-- 流し直したときは、続けてこのファイルももう一度流すこと。

-- ---------------------------------------------------------------------------
-- 1. record_event
-- ---------------------------------------------------------------------------

-- 1セッションの直近の記録を引くための索引（重複判定と1分あたりの上限で使う）
create index if not exists events_session_created_idx on public.events (session_id, created_at desc);

-- 引数と戻り値は今と同じ。/api/track の呼び出しはそのまま動く。
-- 捨てる条件（どちらも記録せずに終わる。エラーにはしない）
--   * 同じ session_id・同じイベント・同じ活動の記録が 10 秒以内にある
--     （activity_id がないイベントは metadata も同じときだけ。違う検索語や絞り込みは捨てない）
--   * 同じ session_id の記録が直近 1 分で 60 件に達している
-- activity_stats / tag_stats への加算は今までどおり、activity_id がある page_view / card_click /
-- apply_click（tag_stats は page_view）だけ。新しいイベント（apply_view・share_click など）は加算しない。
create or replace function public.record_event(
  p_session_id text,
  p_event_type text,
  p_activity_id text,
  p_slug text,
  p_tags jsonb,
  p_metadata jsonb
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  -- 同じセッションの同時の呼び出しを1本ずつにし、重複判定をすり抜けないようにする
  perform pg_advisory_xact_lock(hashtext('record_event'), hashtext(p_session_id));

  if (
    select count(*) from events
    where session_id = p_session_id and created_at > now() - interval '1 minute'
  ) >= 60 then
    return;
  end if;

  if exists (
    select 1 from events
    where session_id = p_session_id
      and event_type = p_event_type
      and activity_id is not distinct from p_activity_id
      and (p_activity_id is not null or metadata is not distinct from p_metadata)
      and created_at > now() - interval '10 seconds'
  ) then
    return;
  end if;

  insert into events (session_id, event_type, activity_id, slug, tags, metadata)
  values (p_session_id, p_event_type, p_activity_id, p_slug, p_tags, p_metadata);

  if p_activity_id is not null then
    if p_event_type = 'page_view' then
      insert into activity_stats (activity_id, slug, view_count)
      values (p_activity_id, p_slug, 1)
      on conflict (activity_id) do update
        set view_count = activity_stats.view_count + 1,
            slug = coalesce(excluded.slug, activity_stats.slug),
            updated_at = now();
    elsif p_event_type = 'card_click' then
      insert into activity_stats (activity_id, slug, card_click_count)
      values (p_activity_id, p_slug, 1)
      on conflict (activity_id) do update
        set card_click_count = activity_stats.card_click_count + 1,
            slug = coalesce(excluded.slug, activity_stats.slug),
            updated_at = now();
    elsif p_event_type = 'apply_click' then
      insert into activity_stats (activity_id, slug, apply_click_count)
      values (p_activity_id, p_slug, 1)
      on conflict (activity_id) do update
        set apply_click_count = activity_stats.apply_click_count + 1,
            slug = coalesce(excluded.slug, activity_stats.slug),
            updated_at = now();
    end if;
  end if;

  if p_event_type = 'page_view' and jsonb_typeof(p_tags) = 'array' then
    insert into tag_stats (tag, view_count)
    select distinct tag, 1
    from jsonb_array_elements_text(p_tags) as tag
    where tag <> ''
    on conflict (tag) do update
      set view_count = tag_stats.view_count + 1,
          updated_at = now();
  end if;
end;
$$;

revoke all on function public.record_event(text, text, text, text, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.record_event(text, text, text, text, jsonb, jsonb) to service_role;

-- ---------------------------------------------------------------------------
-- 2. filter_apply_stats
-- ---------------------------------------------------------------------------

-- 列は今と同じ（filter_name, filter_value, apply_count）。
-- 数えるのは source が付いた新しい形の filter_apply だけ。それより前の行は、変更のたびに
-- 全条件とキーワードを送っていて同じ値を何度も数えてしまうので、集計に入れない（行は消さない）。
--   filter_name: categories / grades / formats / freeOnly（値は true）/
--                month（締切の月。値は 2027-01 の形）/ tag（検索画面で選んだタグ）/ tag_link（タグのチップから来た絞り込み）
-- キーワードは search_keyword_stats に移した。送っていない periods は数えない。
create or replace view public.filter_apply_stats
with (security_invoker = on) as
with filter_events as (
  select metadata, metadata->>'source' as source
  from public.events
  where event_type = 'filter_apply'
    and metadata is not null
    and metadata ? 'source'
), array_values as (
  select filter_name, btrim(filter_value) as filter_value
  from filter_events
  cross join lateral (
    values
      ('categories', case when jsonb_typeof(metadata->'categories') = 'array' then metadata->'categories' else '[]'::jsonb end),
      ('grades', case when jsonb_typeof(metadata->'grades') = 'array' then metadata->'grades' else '[]'::jsonb end),
      ('formats', case when jsonb_typeof(metadata->'formats') = 'array' then metadata->'formats' else '[]'::jsonb end)
  ) as filters(filter_name, filter_values)
  cross join lateral jsonb_array_elements_text(filters.filter_values) as value(filter_value)
)
select filter_name, filter_value, count(*)::bigint as apply_count
from array_values
where filter_value <> ''
group by 1, 2

union all

select 'freeOnly', 'true', count(*)::bigint
from filter_events
where metadata->'freeOnly' = 'true'::jsonb
having count(*) > 0

union all

select 'month', metadata->>'month', count(*)::bigint
from filter_events
where metadata->>'month' ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'
group by 1, 2

union all

select
  case when source = 'tag_link' then 'tag_link' else 'tag' end,
  btrim(metadata->>'tag'),
  count(*)::bigint
from filter_events
where coalesce(btrim(metadata->>'tag'), '') <> ''
group by 1, 2;

-- ---------------------------------------------------------------------------
-- 3. search_keyword_stats
-- ---------------------------------------------------------------------------

-- 確定した検索語ごとの回数と、結果ゼロだった回数。
-- result_count が数値でない行（手で送られた不正な値など）でもビューが壊れないよう、型を確かめてから比べる
create or replace view public.search_keyword_stats
with (security_invoker = on) as
select
  btrim(metadata->>'keyword') as keyword,
  count(*)::bigint as search_count,
  count(*) filter (
    where jsonb_typeof(metadata->'result_count') = 'number' and (metadata->>'result_count')::numeric = 0
  )::bigint as zero_result_count,
  max(created_at) as last_searched_at
from public.events
where event_type = 'search'
  and coalesce(btrim(metadata->>'keyword'), '') <> ''
group by 1;

revoke all on public.filter_apply_stats from anon, authenticated;
revoke all on public.search_keyword_stats from anon, authenticated;
grant select on public.filter_apply_stats to service_role;
grant select on public.search_keyword_stats to service_role;

-- ---------------------------------------------------------------------------
-- 4. 確認（成功すると 3 行出る。すべて ok = true なら完了）
-- ---------------------------------------------------------------------------
select 'record_event に水増し対策が入っている' as check_name,
       pg_get_functiondef('public.record_event(text, text, text, text, jsonb, jsonb)'::regprocedure) like '%interval ''10 seconds''%' as ok
union all
select 'filter_apply_stats: anon 不可・service_role 可・security_invoker',
       not has_table_privilege('anon', 'public.filter_apply_stats', 'select')
       and has_table_privilege('service_role', 'public.filter_apply_stats', 'select')
       and coalesce((select 'security_invoker=on' = any(reloptions) from pg_class where oid = 'public.filter_apply_stats'::regclass), false)
union all
select 'search_keyword_stats: anon 不可・service_role 可・security_invoker',
       not has_table_privilege('anon', 'public.search_keyword_stats', 'select')
       and has_table_privilege('service_role', 'public.search_keyword_stats', 'select')
       and coalesce((select 'security_invoker=on' = any(reloptions) from pg_class where oid = 'public.search_keyword_stats'::regclass), false);
