-- Dev-only check of supabase/migrations/007_widget.sql (run by
-- tests/records-sql.test.sh after 001). Every check raises on failure.
\set ON_ERROR_STOP 1
\o /dev/null
insert into auth.users (id) values ('33333333-3333-3333-3333-333333333333') on conflict do nothing;
insert into public.records (user_id, collection, id, data) values
  ('33333333-3333-3333-3333-333333333333', 'tasks', 'w-today', '{"title":"Today task","dueDate":"2026-12-16","dueTime":"09:00"}'),
  ('33333333-3333-3333-3333-333333333333', 'tasks', 'w-late', '{"title":"Late task","dueDate":"2026-12-10"}'),
  ('33333333-3333-3333-3333-333333333333', 'tasks', 'w-nodate', '{"title":"Any time"}'),
  ('33333333-3333-3333-3333-333333333333', 'tasks', 'w-future', '{"title":"Future","dueDate":"2026-12-20"}'),
  ('33333333-3333-3333-3333-333333333333', 'tasks', 'w-done', '{"title":"Done","dueDate":"2026-12-16","completedAt":"2026-12-16T08:00:00Z"}'),
  ('33333333-3333-3333-3333-333333333333', 'reminders', 'w-rem', '{"title":"Call mum","dueDate":"2026-12-16","dueTime":"18:00"}'),
  ('22222222-2222-2222-2222-222222222222', 'tasks', 'w-other', '{"title":"Not mine","dueDate":"2026-12-16"}');

-- A signed-in user makes a key; anon cannot.
set role anon;
do $$ begin
  begin perform public.widget_key_new(); raise exception 'anon made a key';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
set role authenticated;
set request.jwt.claim.sub = '33333333-3333-3333-3333-333333333333';
select set_config('widget.key', public.widget_key_new(), false);
do $$ begin assert public.widget_key_status(), 'status shows key'; end $$;

-- The widget (anon) reads only today's open items of its own account.
reset request.jwt.claim.sub;
set role anon;
do $$ declare r jsonb := public.widget_today(current_setting('widget.key'), '2026-12-16'); begin
  assert jsonb_array_length(r->'tasks') = 3, 'three open tasks for today: ' || (r->'tasks')::text;
  assert r->'tasks'->0->>'title' = 'Late task' and (r->'tasks'->0->>'late')::boolean, 'late first';
  assert not (r->'tasks')::text like '%Not mine%', 'other account hidden';
  assert r->'reminders'->0->>'title' = 'Call mum', 'reminder shown';
  begin perform public.widget_today('clw_wrongwrongwrongwrongwrong', '2026-12-16'); raise exception 'bad key worked';
  exception when invalid_authorization_specification then null; end;
  begin perform * from public.widget_keys; raise exception 'anon read widget_keys';
  exception when insufficient_privilege then null; end;
end $$;

-- Turning it off stops the key at once.
reset role;
set role authenticated;
set request.jwt.claim.sub = '33333333-3333-3333-3333-333333333333';
select public.widget_key_revoke();
reset request.jwt.claim.sub;
set role anon;
do $$ begin
  begin perform public.widget_today(current_setting('widget.key'), '2026-12-16'); raise exception 'revoked key worked';
  exception when invalid_authorization_specification then null; end;
end $$;
reset role;
delete from public.records where id like 'w-%';
