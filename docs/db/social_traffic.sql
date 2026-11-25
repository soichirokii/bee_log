-- BEE log：X と Instagram からの流入の集計（2026-11-24）。Supabase SQL Editor で手で流す。
-- 既存の track_schema.sql / events_retention_schema.sql / admin_views.sql /
-- tracking_access_lockdown.sql / tracking_v2.sql をすべて流したあとに、このファイルを1回流す。
-- 何度流しても同じ結果になる。テーブル・列・関数・既存のビューは変えない（ビューを足すだけ）。
--
-- 前提
--   * src/lib/track.ts が、utm 付きで来たタブの全部の記録の metadata に
--     utm_source / utm_medium / utm_campaign / utm_content を入れる（utm なしのタブはキーごと入れない）
--   * 「訪問」はタブで最初に送る session_start の件数、「端末」は session_id（端末ごとに同じ値）の種類数
--   * 端末の数は足し算できない（同じ端末が別の日・別の投稿から来ると重なる）ので、
--     画面に出す単位ごとにビューを分けている
--   * 1年を過ぎた events は purge_old_events が消す。ここの数も直近1年ぶんになる
--   * 日付・週は日本時間。週は月曜始まり（date_trunc('week') は ISO 週で月曜始まり）

-- ---------------------------------------------------------------------------
-- 1. 日ごと・週ごとの訪問（X と Instagram の線グラフ）
-- ---------------------------------------------------------------------------

create or replace view public.social_visits_daily
with (security_invoker = on) as
select
  (created_at at time zone 'Asia/Tokyo')::date as visit_date,
  metadata->>'utm_source' as source,
  count(*)::bigint as visit_count,
  count(distinct session_id)::bigint as device_count
from public.events
where event_type = 'session_start'
  and metadata->>'utm_source' in ('x', 'instagram')
group by 1, 2;

create or replace view public.social_visits_weekly
with (security_invoker = on) as
select
  date_trunc('week', created_at at time zone 'Asia/Tokyo')::date as week_start,
  metadata->>'utm_source' as source,
  count(*)::bigint as visit_count,
  count(distinct session_id)::bigint as device_count
from public.events
where event_type = 'session_start'
  and metadata->>'utm_source' in ('x', 'instagram')
group by 1, 2;

-- ---------------------------------------------------------------------------
-- 2. campaign 別・content 別（来たあと何を見て、応募ボタンを押したか）
-- ---------------------------------------------------------------------------

-- campaign / content が付いていないリンク（bio など）は '' にまとめる
create or replace view public.social_campaign_stats
with (security_invoker = on) as
select
  metadata->>'utm_source' as source,
  coalesce(metadata->>'utm_campaign', '') as campaign,
  count(*) filter (where event_type = 'session_start')::bigint as visit_count,
  count(distinct session_id) filter (where event_type = 'session_start')::bigint as device_count,
  count(*) filter (where event_type = 'page_view')::bigint as page_view_count,
  count(distinct activity_id) filter (where event_type = 'page_view')::bigint as activity_count,
  count(*) filter (where event_type = 'apply_click')::bigint as apply_click_count
from public.events
where event_type in ('session_start', 'page_view', 'apply_click')
  and metadata->>'utm_source' in ('x', 'instagram')
group by 1, 2;

create or replace view public.social_content_stats
with (security_invoker = on) as
select
  metadata->>'utm_source' as source,
  coalesce(metadata->>'utm_campaign', '') as campaign,
  coalesce(metadata->>'utm_content', '') as content,
  count(*) filter (where event_type = 'session_start')::bigint as visit_count,
  count(distinct session_id) filter (where event_type = 'session_start')::bigint as device_count,
  count(*) filter (where event_type = 'page_view')::bigint as page_view_count,
  count(distinct activity_id) filter (where event_type = 'page_view')::bigint as activity_count,
  count(*) filter (where event_type = 'apply_click')::bigint as apply_click_count,
  min(created_at) as first_seen_at,
  max(created_at) as last_seen_at
from public.events
where event_type in ('session_start', 'page_view', 'apply_click')
  and metadata->>'utm_source' in ('x', 'instagram')
group by 1, 2, 3;

-- content ごとに、来た人が見た記事と、その記事で押された応募ボタン
create or replace view public.social_content_activities
with (security_invoker = on) as
select
  metadata->>'utm_source' as source,
  coalesce(metadata->>'utm_campaign', '') as campaign,
  coalesce(metadata->>'utm_content', '') as content,
  activity_id,
  count(*) filter (where event_type = 'page_view')::bigint as page_view_count,
  count(distinct session_id) filter (where event_type = 'page_view')::bigint as device_count,
  count(*) filter (where event_type = 'apply_click')::bigint as apply_click_count
from public.events
where event_type in ('page_view', 'apply_click')
  and activity_id is not null
  and metadata->>'utm_source' in ('x', 'instagram')
group by 1, 2, 3, 4;

-- ---------------------------------------------------------------------------
-- 3. 権限（/admin はサーバー側で service_role を使って読む。公開キーからは読めない）
-- ---------------------------------------------------------------------------

revoke all on public.social_visits_daily from public, anon, authenticated;
revoke all on public.social_visits_weekly from public, anon, authenticated;
revoke all on public.social_campaign_stats from public, anon, authenticated;
revoke all on public.social_content_stats from public, anon, authenticated;
revoke all on public.social_content_activities from public, anon, authenticated;
grant select on public.social_visits_daily to service_role;
grant select on public.social_visits_weekly to service_role;
grant select on public.social_campaign_stats to service_role;
grant select on public.social_content_stats to service_role;
grant select on public.social_content_activities to service_role;

-- ---------------------------------------------------------------------------
-- 4. 確認（成功すると 5 行出る。すべて ok = true なら完了）
-- ---------------------------------------------------------------------------
select view_name as check_name,
       not has_table_privilege('anon', ('public.' || view_name)::regclass, 'select')
       and not has_table_privilege('authenticated', ('public.' || view_name)::regclass, 'select')
       and has_table_privilege('service_role', ('public.' || view_name)::regclass, 'select')
       and coalesce((select 'security_invoker=on' = any(reloptions) from pg_class where oid = ('public.' || view_name)::regclass), false)
       as ok
from unnest(array[
  'social_visits_daily',
  'social_visits_weekly',
  'social_campaign_stats',
  'social_content_stats',
  'social_content_activities'
]) as view_name;
