-- Lo que Supabase ya trae de serie y usa el código de la app (src/nucleo/servidor_sql.js), simulado para las pruebas
-- en un PostgreSQL local: los papeles anon / authenticated / authenticator, auth.users y auth.uid() (quién pregunta,
-- sacado del JWT que pone PostgREST en request.jwt.claims) y el almacén de archivos (storage.buckets / storage.objects,
-- con Row Level Security como en Supabase, y storage.foldername).
create extension if not exists pgcrypto;
do $$ begin
  if not exists(select 1 from pg_roles where rolname='anon') then create role anon nologin noinherit; end if;
  if not exists(select 1 from pg_roles where rolname='authenticated') then create role authenticated nologin noinherit; end if;
  if not exists(select 1 from pg_roles where rolname='authenticator') then create role authenticator login password 'prueba' noinherit; end if;
end $$;
grant anon, authenticated to authenticator;

create schema if not exists auth;
create table if not exists auth.users(
  id uuid primary key default gen_random_uuid(),
  email text unique,
  pass text not null default '',
  created_at timestamptz not null default now()
);
create or replace function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claims', true)::json->>'sub', '')::uuid
$$;
grant usage on schema auth to anon, authenticated;
grant execute on function auth.uid() to anon, authenticated;

create schema if not exists storage;
create table if not exists storage.buckets(id text primary key, name text not null, public boolean not null default false);
create table if not exists storage.objects(
  id uuid primary key default gen_random_uuid(),
  bucket_id text references storage.buckets(id),
  name text not null,
  owner uuid,
  created_at timestamptz not null default now(),
  unique(bucket_id, name)
);
alter table storage.objects enable row level security;
create or replace function storage.foldername(name text) returns text[] language sql immutable as $$
  select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1]
$$;
grant usage on schema storage to authenticated;
grant all on storage.objects to authenticated;
grant select on storage.buckets to authenticated;
grant execute on function storage.foldername(text) to authenticated;
