-- BEE log：AI（ChatGPT・Perplexity など）からの流入の集計（2026-12-05）。Supabase SQL Editor で手で流す。
-- 既存の track_schema.sql / events_retention_schema.sql / admin_views.sql /
-- tracking_access_lockdown.sql / tracking_v2.sql をすべて流したあとに、このファイルを1回流す。
-- 何度流しても同じ結果になる。テーブル・列・関数・既存のビューは変えない（ビューを足すだけ）。
--
-- 前提
--   * src/lib/track.ts の trackSessionStart が、タブで最初に送る session_start の metadata に
--     path（最初に開いたページ）と referrer_domain（来る前のサイトのホスト名。自サイト内や不明は ''）を入れる
--   * utm 付きで来たタブは utm_source も入る（小文字）。ChatGPT はリンクに utm_source=chatgpt.com を付ける
--   * 「訪問」は session_start の件数、「端末」は session_id の種類数（social_traffic.sql と同じ数え方）
--   * Google の AI による概要（AI Overviews）から来た人は、通常の Google 検索と区別できないので数えない
--   * 流入元の判定は src/lib/admin-constants.ts の AI_SOURCES と同じ並び。足すときは両方を直す

-- ---------------------------------------------------------------------------
-- 1. AI から来た訪問（1行 = 1訪問）。下の集計ビューのもと
-- ---------------------------------------------------------------------------

create or replace view public.ai_sessions
with (security_invoker = on) as
select *
from (
  select
    created_at,
    session_id,
    coalesce(nullif(metadata->>'path', ''), '/') as path,
    case
      when ref in ('chatgpt.com', 'chat.openai.com') or utm in ('chatgpt.com', 'chatgpt', 'openai') then 'chatgpt'
      when ref = 'perplexity.ai' or ref like '%.perplexity.ai' or utm in ('perplexity', 'perplexity.ai') then 'perplexity'
      when ref = 'gemini.google.com' or utm in ('gemini', 'gemini.google.com') then 'gemini'
      when ref in ('copilot.microsoft.com', 'copilot.cloud.microsoft') or utm in ('copilot', 'copilot.com', 'copilot.microsoft.com') then 'copilot'
      when ref = 'claude.ai' or utm in ('claude', 'claude.ai') then 'claude'
    end as source
  from (
    select
      created_at,
      session_id,
      metadata,
      lower(coalesce(metadata->>'referrer_domain', '')) as ref,
      coalesce(metadata->>'utm_source', '') as utm
    from public.events
    where event_type = 'session_start'
  ) as raw
) as classified
where source is not null;

-- ---------------------------------------------------------------------------
-- 2. 週ごとの訪問（流入元別）と、最初に開いたページ別
-- ---------------------------------------------------------------------------

create or replace view public.ai_visits_weekly
with (security_invoker = on) as
select
  date_trunc('week', created_at at time zone 'Asia/Tokyo')::date as week_start,
  source,
  count(*)::bigint as visit_count,
  count(distinct session_id)::bigint as device_count
from public.ai_sessions
group by 1, 2;

create or replace view public.ai_landing_stats
with (security_invoker = on) as
select
  source,
  path,
  count(*)::bigint as visit_count,
  count(distinct session_id)::bigint as device_count,
  max(created_at) as last_seen_at
from public.ai_sessions
group by 1, 2;

-- ---------------------------------------------------------------------------
-- 3. 権限（/admin はサーバー側で service_role を使って読む。公開キーからは読めない）
-- ---------------------------------------------------------------------------

revoke all on public.ai_sessions from public, anon, authenticated;
revoke all on public.ai_visits_weekly from public, anon, authenticated;
revoke all on public.ai_landing_stats from public, anon, authenticated;
grant select on public.ai_sessions to service_role;
grant select on public.ai_visits_weekly to service_role;
grant select on public.ai_landing_stats to service_role;

-- ---------------------------------------------------------------------------
-- 4. 確認（成功すると 3 行出る。すべて ok = true なら完了）
-- ---------------------------------------------------------------------------
select view_name as check_name,
       not has_table_privilege('anon', ('public.' || view_name)::regclass, 'select')
       and not has_table_privilege('authenticated', ('public.' || view_name)::regclass, 'select')
       and has_table_privilege('service_role', ('public.' || view_name)::regclass, 'select')
       and coalesce((select 'security_invoker=on' = any(reloptions) from pg_class where oid = ('public.' || view_name)::regclass), false)
       as ok
from unnest(array[
  'ai_sessions',
  'ai_visits_weekly',
  'ai_landing_stats'
]) as view_name;
