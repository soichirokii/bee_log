-- BEE log contact form schema. Run this file in the Supabase SQL Editor, then run retention_cron.sql.

create table if not exists public.contacts (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  kind text not null check (kind in ('listing', 'correction', 'partnership', 'other')),
  name text not null check (char_length(name) between 1 and 100),
  email text not null check (char_length(email) between 3 and 254),
  organization text null check (organization is null or char_length(organization) <= 200),
  activity_url text null check (activity_url is null or char_length(activity_url) <= 2048),
  message text not null check (char_length(message) between 1 and 5000),
  privacy_agreed_at timestamptz not null,
  privacy_policy_version text not null,
  status text not null default 'new' check (status in ('new', 'in_progress', 'done', 'spam')),
  resolved_at timestamptz null,
  notified_at timestamptz null,
  constraint contacts_activity_url_only_for_listing check (kind = 'listing' or activity_url is null)
);

create index if not exists contacts_created_at_idx on public.contacts (created_at desc);
create index if not exists contacts_status_resolved_at_idx on public.contacts (status, resolved_at);

create table if not exists public.contact_rate_limits (
  id bigint generated always as identity primary key,
  ip_hash text not null,
  created_at timestamptz not null default now()
);

create index if not exists contact_rate_limits_ip_hash_created_at_idx
  on public.contact_rate_limits (ip_hash, created_at);

-- resolved_at is filled in automatically when status changes in the dashboard.
create or replace function public.contacts_set_resolved_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.status in ('done', 'spam') then
    if old.status is distinct from new.status then
      new.resolved_at := now();
    end if;
  else
    new.resolved_at := null;
  end if;
  return new;
end;
$$;

drop trigger if exists contacts_set_resolved_at on public.contacts;
create trigger contacts_set_resolved_at
  before update of status on public.contacts
  for each row execute function public.contacts_set_resolved_at();

-- Rate limit: 3 per 10 minutes and 10 per 12 hours for each IP hash.
create or replace function public.contact_rate_check(p_ip_hash text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_recent_10m integer;
  v_recent_12h integer;
begin
  -- 同じIPハッシュからの同時送信で上限をすり抜けないようにする
  perform pg_advisory_xact_lock(hashtext(p_ip_hash));

  delete from contact_rate_limits where created_at < now() - interval '12 hours';

  select
    count(*) filter (where created_at > now() - interval '10 minutes'),
    count(*)
  into v_recent_10m, v_recent_12h
  from contact_rate_limits
  where ip_hash = p_ip_hash
    and created_at > now() - interval '12 hours';

  if v_recent_10m >= 3 or v_recent_12h >= 10 then
    return false;
  end if;

  insert into contact_rate_limits (ip_hash) values (p_ip_hash);
  return true;
end;
$$;

revoke all on function public.contact_rate_check(text) from public, anon, authenticated;
grant execute on function public.contact_rate_check(text) to service_role;

-- No policies: only the server's service_role can read or write these tables.
alter table public.contacts enable row level security;
alter table public.contact_rate_limits enable row level security;
revoke all on public.contacts from anon, authenticated;
revoke all on public.contact_rate_limits from anon, authenticated;

-- /api/contact writes with service_role (RLS does not apply to it). Grant explicitly
-- rather than relying on Supabase's default privileges.
grant select, insert, update, delete on public.contacts to service_role;

-- The identity sequence behind contact_rate_limits.id.
do $$
begin
  execute format(
    'revoke all on sequence %s from anon, authenticated',
    pg_get_serial_sequence('public.contact_rate_limits', 'id')
  );
end;
$$;
