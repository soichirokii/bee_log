-- BEE log: stop anon / authenticated access to the tracking tables and admin views.
-- Run this file in the Supabase SQL Editor after events_retention_schema.sql and
-- admin_views.sql. It can be run more than once.
--
-- Why this is safe for the site (checked against the code on 2026-09-28):
--   * The only Supabase client is src/lib/supabase.ts (server-only), created with
--     SUPABASE_SERVICE_ROLE_KEY. No anon key exists in the code or the env.
--   * service_role bypasses RLS and keeps its grants, so /api/track (record_event),
--     the popular tags (tag_stats), /admin (activity_stats, tag_stats and the views)
--     and /api/contact keep working.
--   * record_event and purge_old_events are security definer functions owned by the
--     table owner, so their writes are not affected by RLS either.
--   * The Supabase dashboard and pg_cron run as postgres, which owns these objects.

-- 1. Tables: revoke the default grants Supabase gives anon / authenticated, and turn
--    on RLS with no policies as a second lock.
revoke all on public.events from anon, authenticated;
revoke all on public.activity_stats from anon, authenticated;
revoke all on public.tag_stats from anon, authenticated;

alter table public.events enable row level security;
alter table public.activity_stats enable row level security;
alter table public.tag_stats enable row level security;

-- 2. The identity sequence behind events.id.
do $$
begin
  execute format(
    'revoke all on sequence %s from anon, authenticated',
    pg_get_serial_sequence('public.events', 'id')
  );
end;
$$;

-- 3. Admin views: revoke anon / authenticated, and read the underlying tables with
--    the caller's permissions instead of the view owner's (clears the Security
--    Advisor "security definer view" warning). service_role still reads them because
--    it bypasses RLS and keeps its grants.
revoke all on public.events_daily from anon, authenticated;
revoke all on public.filter_apply_stats from anon, authenticated;
revoke all on public.events_hourly from anon, authenticated;

alter view public.events_daily set (security_invoker = on);
alter view public.filter_apply_stats set (security_invoker = on);
alter view public.events_hourly set (security_invoker = on);

-- With security_invoker the views read the tables as service_role, so make sure it can
-- (the grants may not have been carried over by the 2026-09-28 migration).
grant select on public.events to service_role;
grant select on public.events_daily_archive to service_role;
grant select on public.events_hourly_archive to service_role;
grant select on public.activity_stats to service_role;
grant select on public.tag_stats to service_role;

grant select on public.events_daily to service_role;
grant select on public.filter_apply_stats to service_role;
grant select on public.events_hourly to service_role;

-- 4. Check: every row should show anon_select = false, authenticated_select = false
--    and service_role_select = true.
select
  c.relname,
  has_table_privilege('anon', c.oid, 'select') as anon_select,
  has_table_privilege('authenticated', c.oid, 'select') as authenticated_select,
  has_table_privilege('service_role', c.oid, 'select') as service_role_select
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relname in (
    'events', 'activity_stats', 'tag_stats',
    'events_daily_archive', 'events_hourly_archive',
    'events_daily', 'filter_apply_stats', 'events_hourly'
  )
order by c.relname;
