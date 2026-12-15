create table forestshield.profile_pictures (
  user_id uuid primary key references forestshield.members(id) on delete cascade,
  jpeg text not null check (
    length(jpeg) <= 32000 and jpeg ~ '^data:image/jpeg;base64,/9j/[A-Za-z0-9+/]+={0,2}$'
  )
);
alter table forestshield.profile_pictures enable row level security;
revoke all on forestshield.profile_pictures from public, anon, authenticated;

-- Profile photos are separate from incident and staff-directory responses.
-- Only the signed-in owner can read, replace, or remove their picture.
create function public.forestshield_profile_picture(
  picture text default null,
  save_picture boolean default false
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  viewer uuid := auth.uid();
begin
  if viewer is null or not exists (
    select 1 from auth.users u
    join forestshield.members m on m.id = u.id
    where u.id = viewer and u.email_confirmed_at is not null
      and u.deleted_at is null and (u.banned_until is null or u.banned_until < now())
  ) then
    raise exception 'Sign in with a verified email first';
  end if;
  if save_picture then
    if picture is null then
      delete from forestshield.profile_pictures where user_id = viewer;
    else
      if length(picture) > 32000
        or picture !~ '^data:image/jpeg;base64,/9j/[A-Za-z0-9+/]+={0,2}$' then
        raise exception 'Choose a smaller profile photo';
      end if;
      insert into forestshield.profile_pictures (user_id, jpeg) values (viewer, picture)
      on conflict (user_id) do update set jpeg = excluded.jpeg;
    end if;
  end if;
  return (select jpeg from forestshield.profile_pictures where user_id = viewer);
end;
$$;
revoke all on function public.forestshield_profile_picture(text, boolean) from public, anon;
grant execute on function public.forestshield_profile_picture(text, boolean) to authenticated;
