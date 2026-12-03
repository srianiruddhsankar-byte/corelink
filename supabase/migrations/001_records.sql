-- Corelink cloud data: one row per record (task, history entry, habit, note
-- or reminder). Paste into Supabase -> SQL Editor and run once.
-- Safe to re-run: it only creates what is missing and replaces the functions.
--
-- Rules:
-- - Row Level Security: a signed-in user only ever sees and changes their own rows.
-- - Nothing is hard-deleted by the app. A delete is a tombstone (deleted = true)
--   that keeps the last data, so it can sync to other devices and be recovered.
-- - Every change bumps `version`. sync_push only saves a change if the row is
--   still at the version the device last saw, so one device can never silently
--   overwrite another device's newer edit. Mismatches come back as conflicts.

create table if not exists public.records (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  collection text not null
    check (collection in ('tasks', 'taskHistory', 'habits', 'notes', 'reminders')),
  id text not null check (char_length(id) between 1 and 100),
  data jsonb not null default '{}'::jsonb check (octet_length(data::text) <= 500000),
  deleted boolean not null default false,
  version bigint not null default 1,
  updated_at timestamptz not null default clock_timestamp(),
  primary key (user_id, collection, id)
);

-- Devices pull "everything changed since my last pull".
create index if not exists records_user_updated_idx
  on public.records (user_id, updated_at);

alter table public.records enable row level security;

drop policy if exists "records_select_own" on public.records;
drop policy if exists "records_insert_own" on public.records;
drop policy if exists "records_update_own" on public.records;

create policy "records_select_own" on public.records
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy "records_insert_own" on public.records
  for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy "records_update_own" on public.records
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- No delete policy on purpose: the app uses tombstones. Deleting the account
-- removes its rows through the foreign key.

revoke all on public.records from anon, public;
grant select, insert, update on public.records to authenticated;

-- The server, not the device, owns user_id, version and updated_at.
create or replace function public.records_stamp()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.user_id := auth.uid();
    new.version := 1;
  else
    new.user_id := old.user_id;
    new.collection := old.collection;
    new.id := old.id;
    new.version := old.version + 1;
  end if;
  new.updated_at := clock_timestamp();
  return new;
end;
$$;

drop trigger if exists records_stamp on public.records;
create trigger records_stamp
  before insert or update on public.records
  for each row execute function public.records_stamp();

-- Saves a batch of changes. Each change:
--   { "collection": "notes", "id": "note-...", "data": {...},
--     "deleted": false, "base_version": 3 }
-- base_version 0 means "new record". Returns
--   { "applied": [{collection, id, version, updated_at}],
--     "conflicts": [server row, or {collection, id, missing: true}] }
-- Runs as the caller, so Row Level Security still applies.
create or replace function public.sync_push(changes jsonb)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  change jsonb;
  base bigint;
  saved public.records;
  applied jsonb := '[]'::jsonb;
  conflicts jsonb := '[]'::jsonb;
begin
  if auth.uid() is null then
    raise exception 'Sign in to sync.' using errcode = '28000';
  end if;
  if jsonb_typeof(changes) is distinct from 'array' or jsonb_array_length(changes) > 200 then
    raise exception 'changes must be an array of at most 200 items' using errcode = '22023';
  end if;

  for change in select value from jsonb_array_elements(changes) loop
    base := coalesce((change ->> 'base_version')::bigint, 0);

    if base = 0 then
      insert into public.records (collection, id, data, deleted)
      values (
        change ->> 'collection',
        change ->> 'id',
        coalesce(change -> 'data', '{}'::jsonb),
        coalesce((change ->> 'deleted')::boolean, false)
      )
      on conflict (user_id, collection, id) do nothing
      returning * into saved;
    else
      update public.records as r
      set data = coalesce(change -> 'data', r.data),
          deleted = coalesce((change ->> 'deleted')::boolean, false)
      where r.user_id = auth.uid()
        and r.collection = change ->> 'collection'
        and r.id = change ->> 'id'
        and r.version = base
      returning * into saved;
    end if;

    if found then
      applied := applied || jsonb_build_array(jsonb_build_object(
        'collection', saved.collection, 'id', saved.id,
        'version', saved.version, 'updated_at', saved.updated_at));
    else
      select * into saved from public.records as r
      where r.user_id = auth.uid()
        and r.collection = change ->> 'collection'
        and r.id = change ->> 'id';
      if found then
        conflicts := conflicts || jsonb_build_array(to_jsonb(saved) - 'user_id');
      else
        conflicts := conflicts || jsonb_build_array(jsonb_build_object(
          'collection', change ->> 'collection', 'id', change ->> 'id', 'missing', true));
      end if;
    end if;
  end loop;

  return jsonb_build_object('applied', applied, 'conflicts', conflicts);
end;
$$;

revoke all on function public.sync_push(jsonb) from anon, public;
grant execute on function public.sync_push(jsonb) to authenticated;
