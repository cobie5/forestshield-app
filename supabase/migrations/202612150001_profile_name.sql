-- Signed-in users may change only their own display name.
create function public.forestshield_update_display_name(display_name text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  viewer uuid := auth.uid();
  clean_name text := btrim(display_name);
begin
  if viewer is null or not exists (
    select 1 from auth.users
    where id = viewer and email_confirmed_at is not null
      and deleted_at is null and (banned_until is null or banned_until < now())
  ) then
    raise exception 'Sign in with a verified email first';
  end if;
  if clean_name is null or char_length(clean_name) not between 2 and 80
    or clean_name ~ '[[:cntrl:]]' then
    raise exception 'Enter a display name with 2 to 80 characters';
  end if;
  update forestshield.members
  set full_name = clean_name
  where id = viewer;
  if not found then raise exception 'Open your ForestShield account first'; end if;
  return clean_name;
end;
$$;
revoke all on function public.forestshield_update_display_name(text) from public, anon;
grant execute on function public.forestshield_update_display_name(text) to authenticated;
