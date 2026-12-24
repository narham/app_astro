create or replace function public.set_account_status(
  _user_id uuid,
  _status text,
  _role public.app_role default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  _profile public.profiles%rowtype;
begin
  if (select auth.uid()) is null
     or not (select public.has_role((select auth.uid()), 'admin')) then
    raise exception 'Hanya admin yang dapat melakukan tindakan ini';
  end if;

  if _status = 'rejected' and _user_id = (select auth.uid()) then
    raise exception 'Anda tidak dapat menolak akun sendiri';
  end if;

  if _status not in ('active', 'rejected') then
    raise exception 'Status akun tidak valid';
  end if;

  select * into _profile
  from public.profiles
  where id = _user_id
  for update;

  if not found then
    raise exception 'Akun tidak ditemukan';
  end if;

  if _status = 'rejected' then
    update public.profiles set status = 'rejected' where id = _user_id;
    delete from public.user_roles where user_id = _user_id;
    return;
  end if;

  if _role is null then
    raise exception 'Pilih peran sebelum menyetujui akun';
  end if;

  insert into public.user_roles (user_id, role)
  values (_user_id, _role)
  on conflict (user_id, role) do nothing;

  update public.profiles set status = 'active' where id = _user_id;
end;
$$;

revoke all on function public.set_account_status(uuid, text, public.app_role) from public, anon;
grant execute on function public.set_account_status(uuid, text, public.app_role) to authenticated;
