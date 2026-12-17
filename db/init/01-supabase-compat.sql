-- Runs once when the local Postgres volume is first created.
-- Recreates the bits of the Supabase environment that a public-schema dump refers to,
-- so pg_restore can recreate functions, policies and vector columns unchanged.
create schema if not exists extensions;
create extension if not exists vector with schema extensions;
create extension if not exists pgcrypto with schema extensions;
create extension if not exists "uuid-ossp" with schema extensions;
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role nologin bypassrls; end if;
end $$;
alter database cyberlast set search_path = public, extensions;
