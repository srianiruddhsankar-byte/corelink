-- I-009: delete_my_account removes only the caller and, by cascade, their rows.
set role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', false);
select public.delete_my_account();
reset role;
select case when (select count(*) from auth.users where id = '11111111-1111-1111-1111-111111111111') = 0
  then 'ok - caller deleted' else 'FAIL caller still there' end;
select case when (select count(*) from public.records where user_id = '11111111-1111-1111-1111-111111111111') = 0
  then 'ok - caller rows deleted' else 'FAIL caller rows left' end;
select case when (select count(*) from auth.users where id = '22222222-2222-2222-2222-222222222222') = 1
  then 'ok - other user kept' else 'FAIL other user removed' end;
set role anon;
select set_config('request.jwt.claim.sub', '', false);
do $$ begin
  perform public.delete_my_account();
  raise exception 'FAIL anon could call delete_my_account';
exception when insufficient_privilege then raise notice 'ok - anon cannot call it';
end $$;
reset role;
