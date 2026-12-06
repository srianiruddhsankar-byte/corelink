-- Connect Jarvis (NEXT-08). Paste into Supabase -> SQL Editor and run once,
-- after 001. Safe to re-run.
--
-- Jarvis is optional and not in the app (most users won't have it). The owner
-- makes a key here, in the SQL Editor (runs as the database owner):
--   select public.jarvis_key_new('you@example.com');   -- shows the key once
--   select public.jarvis_key_revoke('you@example.com'); -- turns it off
-- Each account has at most one key. Only a SHA-256 hash of it is stored. Jarvis sends the key to two
-- functions: jarvis_read (read this account's records) and jarvis_push (save
-- changes, with the same version checks as sync_push). They only ever touch
-- the rows of the account that owns the key. Making a new key or revoking it
-- stops the old key at once.

create table if not exists public.jarvis_keys (
  user_id uuid primary key references auth.users (id) on delete cascade,
  key_hash text not null unique,
  created_at timestamptz not null default clock_timestamp(),
  last_used_at timestamptz
);

alter table public.jarvis_keys enable row level security;
-- No policies: only the functions below (security definer) read or write it.
revoke all on public.jarvis_keys from anon, authenticated, public;

-- Inserts made by jarvis_push run without a signed-in user, so the stamp
-- trigger keeps the user_id the function set. A signed-in user's own id
-- still always wins, so nobody can write into another account.
create or replace function public.records_stamp()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.user_id := coalesce(auth.uid(), new.user_id);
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

-- Makes (or replaces) the key for the account with this email. Shown once.
drop function if exists public.jarvis_key_new();
drop function if exists public.jarvis_key_revoke();
drop function if exists public.jarvis_key_status();

create or replace function public.jarvis_key_new(p_email text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  owner uuid;
  new_key text;
begin
  select id into owner from auth.users where lower(email) = lower(trim(p_email));
  if owner is null then
    raise exception 'No Corelink account with that email. Sign in to Corelink once first.';
  end if;
  new_key := 'cl_' || replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
  insert into public.jarvis_keys (user_id, key_hash)
  values (owner, encode(sha256(convert_to(new_key, 'UTF8')), 'hex'))
  on conflict (user_id) do update
    set key_hash = excluded.key_hash, created_at = clock_timestamp(), last_used_at = null;
  return new_key;
end;
$$;

create or replace function public.jarvis_key_revoke(p_email text)
returns text
language sql
security definer
set search_path = ''
as $$
  delete from public.jarvis_keys
  where user_id = (select id from auth.users where lower(email) = lower(trim(p_email)));
  select 'Jarvis key removed.';
$$;

-- Internal: the account a key belongs to, or an error.
create or replace function public.jarvis_user(p_key text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  owner uuid;
begin
  if p_key is null or char_length(p_key) < 20 or char_length(p_key) > 200 then
    raise exception 'Invalid Jarvis key.' using errcode = '28000';
  end if;
  update public.jarvis_keys
  set last_used_at = clock_timestamp()
  where key_hash = encode(sha256(convert_to(p_key, 'UTF8')), 'hex')
  returning user_id into owner;
  if owner is null then
    raise exception 'Invalid Jarvis key.' using errcode = '28000';
  end if;
  return owner;
end;
$$;

-- Live (not deleted) records of the given collections, with their versions.
create or replace function public.jarvis_read(p_key text, p_collections text[])
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  owner uuid := public.jarvis_user(p_key);
begin
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'collection', r.collection, 'id', r.id, 'data', r.data, 'version', r.version)
      order by r.updated_at desc)
    from public.records as r
    where r.user_id = owner
      and r.deleted = false
      and r.collection = any (p_collections)
  ), '[]'::jsonb);
end;
$$;

-- Same contract as sync_push, for the key's account.
create or replace function public.jarvis_push(p_key text, changes jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  owner uuid := public.jarvis_user(p_key);
  change jsonb;
  base bigint;
  saved public.records;
  applied jsonb := '[]'::jsonb;
  conflicts jsonb := '[]'::jsonb;
begin
  if jsonb_typeof(changes) is distinct from 'array' or jsonb_array_length(changes) > 50 then
    raise exception 'changes must be an array of at most 50 items' using errcode = '22023';
  end if;

  for change in select value from jsonb_array_elements(changes) loop
    base := coalesce((change ->> 'base_version')::bigint, 0);

    if base = 0 then
      insert into public.records (user_id, collection, id, data, deleted)
      values (
        owner,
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
      where r.user_id = owner
        and r.collection = change ->> 'collection'
        and r.id = change ->> 'id'
        and r.version = base
      returning * into saved;
    end if;

    if found then
      applied := applied || jsonb_build_array(jsonb_build_object(
        'collection', saved.collection, 'id', saved.id, 'version', saved.version));
    else
      conflicts := conflicts || jsonb_build_array(jsonb_build_object(
        'collection', change ->> 'collection', 'id', change ->> 'id'));
    end if;
  end loop;

  return jsonb_build_object('applied', applied, 'conflicts', conflicts);
end;
$$;

-- Making keys is for the database owner only (SQL Editor), never the app.
revoke all on function public.jarvis_key_new(text) from anon, authenticated, public;
revoke all on function public.jarvis_key_revoke(text) from anon, authenticated, public;
revoke all on function public.jarvis_user(text) from anon, authenticated, public;
revoke all on function public.jarvis_read(text, text[]) from public;
revoke all on function public.jarvis_push(text, jsonb) from public;
-- Jarvis calls these with the public key plus its secret Jarvis key.
grant execute on function public.jarvis_read(text, text[]) to anon, authenticated;
grant execute on function public.jarvis_push(text, jsonb) to anon, authenticated;
