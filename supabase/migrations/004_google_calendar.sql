-- NEXT-07 Google Calendar: one Google refresh token per user. Only the
-- google-calendar Edge Function (service role) reads it. RLS is on with no
-- policies, so the app itself can never read or change this table.
create table if not exists public.google_calendar_tokens (
  user_id uuid primary key references auth.users (id) on delete cascade,
  refresh_token text not null,
  updated_at timestamptz not null default now()
);

alter table public.google_calendar_tokens enable row level security;
revoke all on public.google_calendar_tokens from anon, authenticated;
