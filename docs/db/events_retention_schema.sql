-- BEE log events retention schema. Run this file in the Supabase SQL Editor on a
-- database that already has docs/db/track_schema.sql applied, then run admin_views.sql.
-- It only creates new objects; it does not touch events, activity_stats, tag_stats or
-- record_event.

-- Aggregates moved out of public.events before rows older than one year are purged.
-- Only counts are kept; session IDs and metadata are not.
create table if not exists public.events_daily_archive (
  event_date date not null,
  event_type text not null,
  event_count bigint not null,
  primary key (event_date, event_type)
);

create table if not exists public.events_hourly_archive (
  dow integer not null,
  hour integer not null,
  event_type text not null,
  event_count bigint not null,
  primary key (dow, hour, event_type)
);

alter table public.events_daily_archive enable row level security;
alter table public.events_hourly_archive enable row level security;
revoke all on public.events_daily_archive from anon, authenticated;
revoke all on public.events_hourly_archive from anon, authenticated;

create or replace function public.purge_old_events()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  -- 1年前の日の 00:00 JST。これより前の行を消す
  v_cutoff timestamptz :=
    (date_trunc('day', now() at time zone 'Asia/Tokyo') - interval '1 year') at time zone 'Asia/Tokyo';
begin
  -- cron と手動実行が重なっても、同じ行を二重に退避しない
  perform pg_advisory_xact_lock(hashtext('purge_old_events'));

  insert into events_daily_archive (event_date, event_type, event_count)
  select (created_at at time zone 'Asia/Tokyo')::date, event_type, count(*)
  from events
  where created_at < v_cutoff
  group by 1, 2
  on conflict (event_date, event_type) do update
    set event_count = events_daily_archive.event_count + excluded.event_count;

  insert into events_hourly_archive (dow, hour, event_type, event_count)
  select
    extract(dow from (created_at at time zone 'Asia/Tokyo'))::int,
    extract(hour from (created_at at time zone 'Asia/Tokyo'))::int,
    event_type,
    count(*)
  from events
  where created_at < v_cutoff
  group by 1, 2, 3
  on conflict (dow, hour, event_type) do update
    set event_count = events_hourly_archive.event_count + excluded.event_count;

  delete from events where created_at < v_cutoff;
end;
$$;

revoke all on function public.purge_old_events() from public, anon, authenticated;
