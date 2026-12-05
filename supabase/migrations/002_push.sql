-- NEXT-06c: push notifications when Corelink is closed.
-- Run once in the Supabase SQL editor. Then deploy the send-push Edge Function and run 003_push_cron.sql.
-- One row per device that allowed notifications. Users only see their own rows (RLS).

create table if not exists public.push_subscriptions (
  endpoint text primary key check (char_length(endpoint) between 10 and 1000),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  p256dh text not null check (char_length(p256dh) <= 200),
  auth text not null check (char_length(auth) <= 100),
  settings jsonb not null default '{}'::jsonb check (octet_length(settings::text) <= 1000),
  time_zone text not null default 'UTC' check (char_length(time_zone) <= 64),
  sent jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create index if not exists push_subscriptions_user on public.push_subscriptions (user_id);

alter table public.push_subscriptions enable row level security;

drop policy if exists "own push rows: select" on public.push_subscriptions;
create policy "own push rows: select" on public.push_subscriptions
  for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "own push rows: delete" on public.push_subscriptions;
create policy "own push rows: delete" on public.push_subscriptions
  for delete to authenticated using (user_id = (select auth.uid()));

-- Devices register through push_register only, so users never write the server's "already sent" marks.
revoke insert, update on public.push_subscriptions from anon, authenticated;

-- Saves this device for the signed-in user. A device that was used by another account moves to this one.
create or replace function public.push_register(p_endpoint text, p_p256dh text, p_auth text, p_settings jsonb, p_time_zone text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then raise exception 'Sign in first'; end if;
  insert into public.push_subscriptions (endpoint, user_id, p256dh, auth, settings, time_zone, updated_at)
  values (p_endpoint, me, p_p256dh, p_auth, coalesce(p_settings, '{}'::jsonb), coalesce(p_time_zone, 'UTC'), now())
  on conflict (endpoint) do update set
    user_id = excluded.user_id,
    p256dh = excluded.p256dh,
    auth = excluded.auth,
    settings = excluded.settings,
    time_zone = excluded.time_zone,
    sent = case when public.push_subscriptions.user_id = excluded.user_id then public.push_subscriptions.sent else '{}'::jsonb end,
    updated_at = now();
end;
$$;
revoke all on function public.push_register(text, text, text, jsonb, text) from public, anon;
grant execute on function public.push_register(text, text, text, jsonb, text) to authenticated;
