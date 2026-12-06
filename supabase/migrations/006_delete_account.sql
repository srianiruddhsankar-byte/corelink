-- I-009: "Delete account" in the Profile popup. A signed-in user can delete
-- only their own account. Every table that holds their data (records,
-- push_subscriptions, google_calendar_tokens, jarvis_keys) references
-- auth.users with "on delete cascade", so their rows go with it.
-- Run once in the Supabase SQL editor. Safe to run again.

create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'Not signed in';
  end if;
  delete from auth.users where id = me;
end;
$$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
