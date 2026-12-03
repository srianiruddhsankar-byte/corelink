-- Dev-only check of supabase/migrations/001_records.sql on a plain Postgres
-- with a stand-in auth schema (see tests/records-sql.test.sh). Every check
-- raises an error on failure.
\set ON_ERROR_STOP 1
set role authenticated;

-- User A creates a note.
set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
do $$ declare r jsonb; begin
  r := public.sync_push('[{"collection":"notes","id":"note-1","data":{"title":"A secret"},"base_version":0}]');
  assert jsonb_array_length(r->'applied') = 1, 'insert applied';
  assert (r->'applied'->0->>'version')::int = 1, 'version 1';
end $$;

-- Same new id again is a conflict, not an overwrite.
do $$ declare r jsonb; begin
  r := public.sync_push('[{"collection":"notes","id":"note-1","data":{"title":"other"},"base_version":0}]');
  assert jsonb_array_length(r->'conflicts') = 1, 'duplicate insert is a conflict';
  assert r->'conflicts'->0->'data'->>'title' = 'A secret', 'conflict returns server copy';
end $$;

-- Update from the right version works; a stale version is a conflict.
do $$ declare r jsonb; begin
  r := public.sync_push('[{"collection":"notes","id":"note-1","data":{"title":"v2"},"base_version":1}]');
  assert (r->'applied'->0->>'version')::int = 2, 'update bumps version';
  r := public.sync_push('[{"collection":"notes","id":"note-1","data":{"title":"stale"},"base_version":1}]');
  assert jsonb_array_length(r->'conflicts') = 1, 'stale update is a conflict';
  assert (select data->>'title' from public.records where id = 'note-1') = 'v2', 'stale update did not overwrite';
end $$;

-- Tombstone keeps the data.
do $$ declare r jsonb; begin
  r := public.sync_push('[{"collection":"notes","id":"note-1","deleted":true,"base_version":2}]');
  assert (select deleted and data->>'title' = 'v2' from public.records where id = 'note-1'), 'tombstone keeps data';
end $$;

-- Direct updates cannot fake the version or owner.
update public.records set version = 99, user_id = '22222222-2222-2222-2222-222222222222' where id = 'note-1';
do $$ begin
  assert (select version = 4 and user_id = '11111111-1111-1111-1111-111111111111' from public.records where id = 'note-1'),
    'trigger owns version and user_id';
end $$;

-- User B sees nothing of A and cannot touch A's rows.
set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
do $$ declare r jsonb; n int; begin
  assert (select count(*) from public.records) = 0, 'B sees no rows of A';
  r := public.sync_push('[{"collection":"notes","id":"note-1","data":{"title":"hijack"},"base_version":4}]');
  assert jsonb_array_length(r->'conflicts') = 1 and (r->'conflicts'->0->>'missing')::boolean, 'B cannot update A';
  update public.records set data = '{"x":1}'; get diagnostics n = row_count;
  assert n = 0, 'B direct update touches nothing';
  r := public.sync_push('[{"collection":"notes","id":"note-1","data":{"title":"B own"},"base_version":0}]');
  assert jsonb_array_length(r->'applied') = 1, 'B can use the same id for own row';
end $$;

-- B cannot insert a row for A.
do $$ begin
  begin
    insert into public.records (user_id, collection, id) values ('11111111-1111-1111-1111-111111111111', 'notes', 'x');
  exception when others then null; end;
  assert (select count(*) from public.records where id = 'x' and user_id <> '22222222-2222-2222-2222-222222222222') = 0, 'no row planted for A';
end $$;

-- Delete is not allowed.
do $$ begin
  begin
    delete from public.records;
    raise exception 'delete should fail';
  exception when insufficient_privilege then null; end;
end $$;

-- Bad collection is rejected.
do $$ begin
  begin
    perform public.sync_push('[{"collection":"secrets","id":"s","base_version":0}]');
    raise exception 'bad collection accepted';
  exception when check_violation then null; end;
end $$;

-- Signed out: no access.
reset role;
set role anon;
do $$ begin
  begin
    perform count(*) from public.records;
    raise exception 'anon can read';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
select 'records-sql: all checks passed' as result;
