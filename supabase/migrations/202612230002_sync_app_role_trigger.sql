-- Ensure app_metadata.role updates from Supabase Auth Admin API (e.g. createUser / updateUserById)
-- always synchronize immediately into public.profiles.role.

create or replace function private.sync_user_app_role()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role text;
begin
  v_role := new.raw_app_meta_data ->> 'role';
  if v_role in ('admin', 'moderator', 'user') then
    update public.profiles
    set role = v_role
    where id = new.id
      and role is distinct from v_role;
  end if;
  return new;
end;
$$;

drop trigger if exists on_auth_user_app_meta_updated on auth.users;
create trigger on_auth_user_app_meta_updated
  after update of raw_app_meta_data on auth.users
  for each row execute function private.sync_user_app_role();

-- Backfill any existing users whose raw_app_meta_data already has an authoritative role
update public.profiles p
set role = u.raw_app_meta_data ->> 'role'
from auth.users u
where u.id = p.id
  and (u.raw_app_meta_data ->> 'role') in ('admin', 'moderator', 'user')
  and p.role is distinct from (u.raw_app_meta_data ->> 'role');
