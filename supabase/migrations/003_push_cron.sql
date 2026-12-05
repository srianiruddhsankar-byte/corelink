-- NEXT-06c: run the send-push Edge Function every minute.
-- Run once in the Supabase SQL editor, after 002_push.sql and after deploying send-push.
-- The job proves itself with a random secret that lives only in Vault; nobody needs to copy it.

create extension if not exists pg_cron;
create extension if not exists pg_net;

-- A random secret, kept in Vault, so only the scheduled job can run the sender.
do $$
begin
  if not exists (select 1 from vault.secrets where name = 'push_cron_secret') then
    perform vault.create_secret(replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''), 'push_cron_secret');
  end if;
end $$;

create or replace function public.push_check_secret(candidate text)
returns boolean
language sql
security definer
set search_path = ''
as $$
  select exists (select 1 from vault.decrypted_secrets where name = 'push_cron_secret' and decrypted_secret = candidate);
$$;
revoke all on function public.push_check_secret(text) from public, anon, authenticated;
grant execute on function public.push_check_secret(text) to service_role;

-- Every minute, ask the send-push function to send what is due.
select cron.unschedule('corelink-send-push') where exists (select 1 from cron.job where jobname = 'corelink-send-push');
select cron.schedule('corelink-send-push', '* * * * *', $$
  select net.http_post(
    url := 'https://uxtljbnljoelsvhusivo.supabase.co/functions/v1/send-push',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'push_cron_secret')
    ),
    body := '{}'::jsonb
  );
$$);
