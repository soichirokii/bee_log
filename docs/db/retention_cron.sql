-- BEE log retention jobs. Enable the pg_cron extension first, then run this file
-- after events_retention_schema.sql, admin_views.sql, contact_schema.sql and tracking_access_lockdown.sql.

-- 対応完了から1年たった問い合わせを毎日 03:15 JST（18:15 UTC）に削除
select cron.schedule(
  'contacts-retention',
  '15 18 * * *',
  $$
    delete from public.contacts
    where status = 'done' and resolved_at < now() - interval '1 year';
    delete from public.contacts
    where status = 'spam' and resolved_at < now() - interval '30 days';
  $$
);

-- IPハッシュを毎時削除（最大でも約13時間で消える）
select cron.schedule(
  'contact-rate-limits-cleanup',
  '0 * * * *',
  $$ delete from public.contact_rate_limits where created_at < now() - interval '12 hours'; $$
);

-- 1年より古いアクセス記録を、集計を退避してから毎日 03:30 JST（18:30 UTC）に削除（purge_old_events は events_retention_schema.sql）
select cron.schedule(
  'events-retention',
  '30 18 * * *',
  $$ select public.purge_old_events(); $$
);
