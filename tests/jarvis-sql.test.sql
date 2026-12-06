-- Dev-only check of supabase/migrations/005_jarvis.sql (run by
-- tests/records-sql.test.sh after 001). Every check raises on failure.
\set ON_ERROR_STOP 1
\o /dev/null
update auth.users set email = 'Ani@Example.com' where id = '11111111-1111-1111-1111-111111111111';

-- The owner (SQL Editor) makes a key by email; a signed-in user cannot.
select set_config('jarvis.key', public.jarvis_key_new(' ani@example.com'), false);
set role authenticated;
set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
do $$ begin
  begin
    perform public.jarvis_key_new('ani@example.com');
    raise exception 'app user made a key';
  exception when insufficient_privilege then null; end;
end $$;

-- Jarvis (anon, no user) uses the key: insert, read, update, stale = conflict.
reset request.jwt.claim.sub;
set role anon;
do $$ declare r jsonb; k text := current_setting('jarvis.key'); begin
  r := public.jarvis_push(k, '[{"collection":"tasks","id":"task-j1","data":{"title":"Buy milk"},"base_version":0}]');
  assert jsonb_array_length(r->'applied') = 1, 'jarvis insert applied';
  r := public.jarvis_read(k, array['tasks']);
  assert jsonb_array_length(r) = 1 and r->0->'data'->>'title' = 'Buy milk', 'jarvis reads own task';
  r := public.jarvis_push(k, '[{"collection":"tasks","id":"task-j1","data":{"title":"Buy oat milk"},"base_version":1}]');
  assert (r->'applied'->0->>'version')::int = 2, 'jarvis update bumps version';
  r := public.jarvis_push(k, '[{"collection":"tasks","id":"task-j1","data":{"title":"stale"},"base_version":1}]');
  assert jsonb_array_length(r->'conflicts') = 1, 'stale jarvis update is a conflict';
  r := public.jarvis_push(k, '[{"collection":"tasks","id":"task-j1","deleted":true,"base_version":2}]');
  r := public.jarvis_read(k, array['tasks']);
  assert jsonb_array_length(r) = 0, 'deleted rows are not read';
  begin
    perform public.jarvis_read('cl_wrongwrongwrongwrongwrong', array['tasks']);
    raise exception 'wrong key worked';
  exception when invalid_authorization_specification then null; end;
  begin
    perform public.jarvis_key_new('ani@example.com');
    raise exception 'anon made a key';
  exception when insufficient_privilege then null; end;
  begin
    perform * from public.jarvis_keys;
    raise exception 'anon read keys';
  exception when insufficient_privilege then null; end;
end $$;

-- The row belongs to user A and user B cannot see it.
reset role;
do $$ begin
  assert (select user_id from public.records where id = 'task-j1') = '11111111-1111-1111-1111-111111111111', 'row owned by key owner';
end $$;
set role authenticated;
set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
do $$ begin
  assert (select count(*) from public.records where id = 'task-j1') = 0, 'other user cannot see it';
end $$;

-- A new key stops the old one; revoke stops the new one.
reset role;
select set_config('jarvis.key2', public.jarvis_key_new('ani@example.com'), false);
do $$ begin
  begin
    perform public.jarvis_read(current_setting('jarvis.key'), array['tasks']);
    raise exception 'old key still works';
  exception when invalid_authorization_specification then null; end;
end $$;
do $$ begin
  assert jsonb_typeof(public.jarvis_read(current_setting('jarvis.key2'), array['tasks'])) = 'array', 'new key works';
end $$;
select public.jarvis_key_revoke('ani@example.com');
do $$ begin
  begin
    perform public.jarvis_read(current_setting('jarvis.key2'), array['tasks']);
    raise exception 'revoked key still works';
  exception when invalid_authorization_specification then null; end;
end $$;
\o
select 'jarvis-sql: all checks passed' as result;
