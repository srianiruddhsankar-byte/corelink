#!/bin/sh
# Dev-only: checks the Supabase migration (RLS, versions, tombstones) on a
# local Postgres. Usage: PGHOST=... PGPORT=... sh tests/records-sql.test.sh
# Creates and drops a scratch database named corelink_sql_test.
set -e
cd "$(dirname "$0")/.."
psql -q -c "drop database if exists corelink_sql_test" -c "create database corelink_sql_test"
psql -q -v ON_ERROR_STOP=1 -d corelink_sql_test <<'SQL'
create schema auth;
create table auth.users (id uuid primary key, email text);
create function auth.uid() returns uuid language sql stable
  as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
do $$ begin
  if not exists (select from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
end $$;
grant usage on schema public, auth to anon, authenticated;
insert into auth.users values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');
SQL
psql -q -v ON_ERROR_STOP=1 -d corelink_sql_test -f supabase/migrations/001_records.sql 2>/dev/null
psql -q -v ON_ERROR_STOP=1 -d corelink_sql_test -f supabase/migrations/001_records.sql 2>/dev/null
psql -q -v ON_ERROR_STOP=1 -d corelink_sql_test -t -f tests/records-sql.test.sql
psql -q -v ON_ERROR_STOP=1 -d corelink_sql_test -f supabase/migrations/005_jarvis.sql 2>/dev/null
psql -q -v ON_ERROR_STOP=1 -d corelink_sql_test -f supabase/migrations/005_jarvis.sql 2>/dev/null
psql -q -v ON_ERROR_STOP=1 -d corelink_sql_test -t -f tests/jarvis-sql.test.sql
psql -q -v ON_ERROR_STOP=1 -d corelink_sql_test -f supabase/migrations/006_delete_account.sql
psql -q -v ON_ERROR_STOP=1 -d corelink_sql_test -t -f tests/delete-account-sql.test.sql
psql -q -v ON_ERROR_STOP=1 -d corelink_sql_test -f supabase/migrations/007_widget.sql
psql -q -v ON_ERROR_STOP=1 -d corelink_sql_test -f supabase/migrations/007_widget.sql
psql -q -v ON_ERROR_STOP=1 -d corelink_sql_test -t -f tests/widget-sql.test.sql
psql -q -c "drop database corelink_sql_test"
