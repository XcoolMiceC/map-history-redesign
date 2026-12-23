-- Cultural Chelyabinsk 2027 — Production PostgreSQL Schema, RLS, Triggers & Storage
-- Follows Supabase & Postgres security best practices:
--   - RLS enabled on every public table
--   - Explicit GRANTs for anon/authenticated (works even when auto-grant is disabled)
--   - Helper functions in non-exposed `private` schema with explicit auth.uid() checks
--   - Never reads user_metadata for authorization (role stored in profiles + app_metadata)
--   - Wrap auth.uid() in (select auth.uid()) for Postgres RLS initPlan caching

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

-- ---------------------------------------------------------------------------
-- 1. Core tables
-- ---------------------------------------------------------------------------

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  user_num integer generated always as identity unique not null,
  email text not null unique,
  name text not null default '',
  role text not null default 'user' check (role in ('user', 'moderator', 'admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.user_places (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  short_title text not null,
  address text not null,
  lat double precision not null,
  lon double precision not null,
  category text not null default 'other',
  description_today text not null default '',
  description_history text not null default '',
  image_today text,
  image_history text,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  reject_reason text,
  moderated_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_user_places_user_id on public.user_places(user_id);
create index if not exists idx_user_places_status on public.user_places(status);
create index if not exists idx_user_places_created_at on public.user_places(created_at desc);

create table if not exists public.favorites (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  place_id text not null,
  place_type text not null default 'system',
  created_at timestamptz not null default now(),
  unique (user_id, place_id, place_type)
);

create index if not exists idx_favorites_user_id on public.favorites(user_id);

create table if not exists public.afisha_events (
  id bigint generated always as identity primary key,
  title text not null,
  description text not null default '',
  venue text not null default '',
  place_id text,
  category text not null default 'other',
  price text not null default '',
  image text,
  starts_at timestamptz not null,
  status text not null default 'published' check (status in ('draft', 'published')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_afisha_status_starts on public.afisha_events(status, starts_at);

create table if not exists public.cultural_routes (
  id bigint generated always as identity primary key,
  slug text not null unique,
  title text not null,
  audience text not null default '',
  description text not null default '',
  duration text not null default '',
  budget text not null default '',
  status text not null default 'published' check (status in ('draft', 'published')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_cultural_routes_status on public.cultural_routes(status);

create table if not exists public.route_stops (
  id bigint generated always as identity primary key,
  route_id bigint not null references public.cultural_routes(id) on delete cascade,
  num integer not null,
  title text not null,
  desc_text text not null default '',
  place_id text,
  lat double precision,
  lon double precision
);

create index if not exists idx_route_stops_route_num on public.route_stops(route_id, num);

-- Server-only secrets table (never exposed to PostgREST / anon / authenticated)
create table if not exists private.app_secrets (
  key text primary key,
  value text not null,
  updated_at timestamptz not null default now()
);

alter table private.app_secrets enable row level security;
revoke all on table private.app_secrets from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2. Helper functions & triggers (in non-exposed `private` schema)
-- ---------------------------------------------------------------------------

create or replace function private.is_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role in ('admin', 'moderator')
  );
$$;

revoke all on function private.is_staff() from public;
grant execute on function private.is_staff() to authenticated;

create or replace function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role = 'admin'
  );
$$;

revoke all on function private.is_admin() from public;
grant execute on function private.is_admin() to authenticated;

create or replace function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function private.set_updated_at();

drop trigger if exists trg_user_places_updated_at on public.user_places;
create trigger trg_user_places_updated_at
  before update on public.user_places
  for each row execute function private.set_updated_at();

drop trigger if exists trg_afisha_updated_at on public.afisha_events;
create trigger trg_afisha_updated_at
  before update on public.afisha_events
  for each row execute function private.set_updated_at();

drop trigger if exists trg_routes_updated_at on public.cultural_routes;
create trigger trg_routes_updated_at
  before update on public.cultural_routes
  for each row execute function private.set_updated_at();

-- Prevent regular users from escalating their own role in public.profiles
create or replace function private.guard_profile_role()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.role is distinct from old.role then
    -- Allow Postgres / service_role (where auth.uid() is null) or an actual admin
    if auth.uid() is not null and not private.is_admin() then
      raise exception 'Insufficient privileges to change user role';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_guard_profile_role on public.profiles;
create trigger trg_guard_profile_role
  before update on public.profiles
  for each row execute function private.guard_profile_role();

-- Automatically mirror new auth.users signups into public.profiles.
-- Authorization role comes strictly from raw_app_meta_data (service_role only), NEVER user_metadata.
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role text;
  v_name text;
begin
  v_role := case
    when (new.raw_app_meta_data ->> 'role') in ('admin', 'moderator', 'user')
      then new.raw_app_meta_data ->> 'role'
    else 'user'
  end;

  v_name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'name'), ''),
    split_part(coalesce(new.email, 'user'), '@', 1)
  );

  insert into public.profiles (id, email, name, role)
  values (new.id, lower(trim(new.email)), v_name, v_role)
  on conflict (id) do update
    set email = excluded.email,
        name = case when excluded.name <> '' then excluded.name else public.profiles.name end;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- ---------------------------------------------------------------------------
-- 3. Explicit Grants (Data API exposure) + Row Level Security
-- ---------------------------------------------------------------------------

grant usage on schema public to anon, authenticated;

grant select on public.user_places, public.afisha_events, public.cultural_routes, public.route_stops to anon;
grant select, insert, update, delete on
  public.profiles,
  public.user_places,
  public.favorites,
  public.afisha_events,
  public.cultural_routes,
  public.route_stops
to authenticated;

grant usage, select on all sequences in schema public to authenticated;

alter table public.profiles enable row level security;
alter table public.user_places enable row level security;
alter table public.favorites enable row level security;
alter table public.afisha_events enable row level security;
alter table public.cultural_routes enable row level security;
alter table public.route_stops enable row level security;

-- profiles
drop policy if exists "profiles_select_own_or_staff" on public.profiles;
create policy "profiles_select_own_or_staff"
  on public.profiles for select
  to authenticated
  using ((select auth.uid()) = id or (select private.is_staff()));

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

drop policy if exists "profiles_update_admin" on public.profiles;
create policy "profiles_update_admin"
  on public.profiles for update
  to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

drop policy if exists "profiles_delete_admin" on public.profiles;
create policy "profiles_delete_admin"
  on public.profiles for delete
  to authenticated
  using ((select private.is_admin()));

-- user_places
drop policy if exists "places_select_anon" on public.user_places;
create policy "places_select_anon"
  on public.user_places for select
  to anon
  using (status = 'approved');

drop policy if exists "places_select_auth" on public.user_places;
create policy "places_select_auth"
  on public.user_places for select
  to authenticated
  using (
    status = 'approved'
    or (select auth.uid()) = user_id
    or (select private.is_staff())
  );

drop policy if exists "places_insert_auth" on public.user_places;
create policy "places_insert_auth"
  on public.user_places for insert
  to authenticated
  with check (
    (select auth.uid()) = user_id
    and (status = 'pending' or (select private.is_staff()))
  );

drop policy if exists "places_update_owner" on public.user_places;
create policy "places_update_owner"
  on public.user_places for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and (status = 'pending' or (select private.is_staff()))
  );

drop policy if exists "places_update_staff" on public.user_places;
create policy "places_update_staff"
  on public.user_places for update
  to authenticated
  using ((select private.is_staff()))
  with check ((select private.is_staff()));

drop policy if exists "places_delete_owner_or_staff" on public.user_places;
create policy "places_delete_owner_or_staff"
  on public.user_places for delete
  to authenticated
  using ((select auth.uid()) = user_id or (select private.is_staff()));

-- favorites
drop policy if exists "favorites_select_own" on public.favorites;
create policy "favorites_select_own"
  on public.favorites for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "favorites_insert_own" on public.favorites;
create policy "favorites_insert_own"
  on public.favorites for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "favorites_delete_own" on public.favorites;
create policy "favorites_delete_own"
  on public.favorites for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- afisha_events
drop policy if exists "afisha_select_anon" on public.afisha_events;
create policy "afisha_select_anon"
  on public.afisha_events for select
  to anon
  using (status = 'published');

drop policy if exists "afisha_select_auth" on public.afisha_events;
create policy "afisha_select_auth"
  on public.afisha_events for select
  to authenticated
  using (status = 'published' or (select private.is_staff()));

drop policy if exists "afisha_insert_staff" on public.afisha_events;
create policy "afisha_insert_staff"
  on public.afisha_events for insert
  to authenticated
  with check ((select private.is_staff()));

drop policy if exists "afisha_update_staff" on public.afisha_events;
create policy "afisha_update_staff"
  on public.afisha_events for update
  to authenticated
  using ((select private.is_staff()))
  with check ((select private.is_staff()));

drop policy if exists "afisha_delete_staff" on public.afisha_events;
create policy "afisha_delete_staff"
  on public.afisha_events for delete
  to authenticated
  using ((select private.is_staff()));

-- cultural_routes
drop policy if exists "routes_select_anon" on public.cultural_routes;
create policy "routes_select_anon"
  on public.cultural_routes for select
  to anon
  using (status = 'published');

drop policy if exists "routes_select_auth" on public.cultural_routes;
create policy "routes_select_auth"
  on public.cultural_routes for select
  to authenticated
  using (status = 'published' or (select private.is_staff()));

drop policy if exists "routes_insert_staff" on public.cultural_routes;
create policy "routes_insert_staff"
  on public.cultural_routes for insert
  to authenticated
  with check ((select private.is_staff()));

drop policy if exists "routes_update_staff" on public.cultural_routes;
create policy "routes_update_staff"
  on public.cultural_routes for update
  to authenticated
  using ((select private.is_staff()))
  with check ((select private.is_staff()));

drop policy if exists "routes_delete_staff" on public.cultural_routes;
create policy "routes_delete_staff"
  on public.cultural_routes for delete
  to authenticated
  using ((select private.is_staff()));

-- route_stops
drop policy if exists "route_stops_select_anon" on public.route_stops;
create policy "route_stops_select_anon"
  on public.route_stops for select
  to anon
  using (
    exists (
      select 1 from public.cultural_routes r
      where r.id = route_id and r.status = 'published'
    )
  );

drop policy if exists "route_stops_select_auth" on public.route_stops;
create policy "route_stops_select_auth"
  on public.route_stops for select
  to authenticated
  using (
    (select private.is_staff())
    or exists (
      select 1 from public.cultural_routes r
      where r.id = route_id and r.status = 'published'
    )
  );

drop policy if exists "route_stops_insert_staff" on public.route_stops;
create policy "route_stops_insert_staff"
  on public.route_stops for insert
  to authenticated
  with check ((select private.is_staff()));

drop policy if exists "route_stops_update_staff" on public.route_stops;
create policy "route_stops_update_staff"
  on public.route_stops for update
  to authenticated
  using ((select private.is_staff()))
  with check ((select private.is_staff()));

drop policy if exists "route_stops_delete_staff" on public.route_stops;
create policy "route_stops_delete_staff"
  on public.route_stops for delete
  to authenticated
  using ((select private.is_staff()));

-- ---------------------------------------------------------------------------
-- 4. Storage bucket `uploads` + RLS policies (SELECT + INSERT + UPDATE + DELETE)
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'uploads',
  'uploads',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "uploads_public_select" on storage.objects;
create policy "uploads_public_select"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'uploads');

drop policy if exists "uploads_auth_insert" on storage.objects;
create policy "uploads_auth_insert"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'uploads'
    and (select auth.uid()) is not null
  );

drop policy if exists "uploads_auth_update" on storage.objects;
create policy "uploads_auth_update"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'uploads'
    and ((select auth.uid()) = owner or (select private.is_staff()))
  )
  with check (bucket_id = 'uploads');

drop policy if exists "uploads_auth_delete" on storage.objects;
create policy "uploads_auth_delete"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'uploads'
    and ((select auth.uid()) = owner or (select private.is_staff()))
  );
