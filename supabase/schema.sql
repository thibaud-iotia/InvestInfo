-- InvestInfo — Supabase schema
-- Paste in Supabase › SQL Editor › New query, then Run. Safe to run again.

-- Profile + default settings, one row per user.
create table if not exists public.user_state (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  settings   jsonb  not null,
  profile    jsonb  not null,
  updated_ms bigint not null
);

-- Simulated properties. "deleted" rows are tombstones so deletions reach other devices.
create table if not exists public.properties (
  user_id    uuid   not null references auth.users (id) on delete cascade,
  id         text   not null,
  data       jsonb,
  updated_ms bigint not null,
  deleted    boolean not null default false,
  primary key (user_id, id)
);

alter table public.user_state enable row level security;
alter table public.properties enable row level security;

-- Table privileges for signed-in users: some projects do not grant them by default, which gives
-- "permission denied for table". RLS below still limits each user to their own rows.
-- "anon" (not signed in) gets nothing on purpose.
grant select, insert, update on public.user_state, public.properties to authenticated;

-- Each user only sees and writes their own rows.
drop policy if exists "own state" on public.user_state;
create policy "own state" on public.user_state
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "own properties" on public.properties;
create policy "own properties" on public.properties
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Lets a signed-in user delete their own account (and, by cascade, their data).
create or replace function public.delete_my_account()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from auth.users where id = auth.uid();
$$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
