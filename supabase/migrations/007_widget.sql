-- Android home screen widget (NEXT-34). Paste into Supabase -> SQL Editor and
-- run once, after 001. Safe to re-run. Not connected to Jarvis.
--
-- A signed-in user makes a widget key in Profile (widget_key_new). It is shown
-- once; only its SHA-256 hash is stored. The widget sends the key to
-- widget_today, which only READS today's open tasks and reminders of the
-- account that owns the key. A new key or "Turn off" stops the old key at once.

create table if not exists public.widget_keys (
  user_id uuid primary key references auth.users (id) on delete cascade,
  key_hash text not null unique,
  created_at timestamptz not null default clock_timestamp(),
  last_used_at timestamptz
);

alter table public.widget_keys enable row level security;
-- No policies: only the functions below (security definer) touch it.
revoke all on public.widget_keys from anon, authenticated, public;

create or replace function public.widget_key_new()
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  owner uuid := auth.uid();
  new_key text;
begin
  if owner is null then
    raise exception 'Sign in first.' using errcode = '28000';
  end if;
  new_key := 'clw_' || replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
  insert into public.widget_keys (user_id, key_hash)
  values (owner, encode(sha256(convert_to(new_key, 'UTF8')), 'hex'))
  on conflict (user_id) do update
    set key_hash = excluded.key_hash, created_at = clock_timestamp(), last_used_at = null;
  return new_key;
end;
$$;

create or replace function public.widget_key_revoke()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.widget_keys where user_id = auth.uid();
$$;

create or replace function public.widget_key_status()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.widget_keys where user_id = auth.uid());
$$;

-- Today's open tasks (due today or late, or with no date) and today's
-- reminders. p_day is the phone's local date. Titles and times only.
create or replace function public.widget_today(p_key text, p_day date)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  owner uuid;
  day_key text := to_char(p_day, 'YYYY-MM-DD');
begin
  if p_key is null or char_length(p_key) < 20 or char_length(p_key) > 200 then
    raise exception 'Invalid widget key.' using errcode = '28000';
  end if;
  update public.widget_keys
  set last_used_at = clock_timestamp()
  where key_hash = encode(sha256(convert_to(p_key, 'UTF8')), 'hex')
  returning user_id into owner;
  if owner is null then
    raise exception 'Invalid widget key.' using errcode = '28000';
  end if;

  return jsonb_build_object(
    'tasks', coalesce((
      select jsonb_agg(jsonb_build_object(
          'title', left(r.data->>'title', 120),
          'time', r.data->>'dueTime',
          'late', (r.data->>'dueDate') < day_key)
        order by (r.data->>'dueDate') is null, r.data->>'dueDate', r.data->>'dueTime' nulls last)
      from public.records r
      where r.user_id = owner and r.collection = 'tasks' and not r.deleted
        and coalesce(r.data->>'completedAt', '') = ''
        and coalesce(r.data->>'dueDate', day_key) <= day_key
    ), '[]'::jsonb),
    'reminders', coalesce((
      select jsonb_agg(jsonb_build_object(
          'title', left(r.data->>'title', 120),
          'time', r.data->>'dueTime')
        order by r.data->>'dueTime' nulls first)
      from public.records r
      where r.user_id = owner and r.collection = 'reminders' and not r.deleted
        and r.data->>'dueDate' = day_key
    ), '[]'::jsonb)
  );
end;
$$;

revoke all on function public.widget_key_new(), public.widget_key_revoke(),
  public.widget_key_status(), public.widget_today(text, date) from public;
grant execute on function public.widget_key_new(), public.widget_key_revoke(),
  public.widget_key_status() to authenticated;
grant execute on function public.widget_today(text, date) to anon, authenticated;
