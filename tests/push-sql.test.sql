-- Dev-only check of supabase/migrations/002_push.sql (see tests/push-sql.test.sh).
\set ON_ERROR_STOP 1
set role authenticated;
set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
select public.push_register('https://push.example/device-1', 'key', 'auth', '{"reminders":true}', 'Asia/Kolkata');
do $$ begin
  assert (select count(*) from public.push_subscriptions) = 1, 'A sees own device';
  begin
    update public.push_subscriptions set sent = '{"x":true}';
    raise exception 'direct update should be refused';
  exception when insufficient_privilege then null; end;
  begin
    insert into public.push_subscriptions (endpoint, p256dh, auth) values ('https://push.example/x', 'k', 'a');
    raise exception 'direct insert should be refused';
  exception when insufficient_privilege then null; end;
end $$;

set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
do $$ begin
  assert (select count(*) from public.push_subscriptions) = 0, 'B cannot see A''s device';
  delete from public.push_subscriptions;
end $$;
-- Same device signs in as B: the row moves to B.
select public.push_register('https://push.example/device-1', 'key2', 'auth2', '{}', 'UTC');
do $$ begin
  assert (select count(*) from public.push_subscriptions) = 1, 'device moved to B';
end $$;
set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
do $$ begin
  assert (select count(*) from public.push_subscriptions) = 0, 'A no longer has it';
end $$;
reset role;
do $$ begin
  assert (select count(*) from public.push_subscriptions) = 1, 'one row in all';
end $$;
select 'ok - push_subscriptions RLS and push_register';
