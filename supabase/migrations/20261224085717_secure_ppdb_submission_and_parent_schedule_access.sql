create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create or replace function private.ppdb_object_exists(_application_id uuid, _path text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select _path like 'ppdb/' || _application_id::text || '/%'
    and exists (
      select 1
      from storage.objects
      where bucket_id = 'private-files'
        and name = _path
    );
$$;

revoke all on function private.ppdb_object_exists(uuid, text) from public, anon, authenticated;
grant execute on function private.ppdb_object_exists(uuid, text) to anon, authenticated, service_role;

drop policy if exists "ppdb public insert" on public.ppdb_applications;
create policy "ppdb public insert"
  on public.ppdb_applications
  for insert
  to anon, authenticated
  with check (
    (select settings.ppdb_open from public.site_settings settings where settings.id = true)
    and status = 'baru'
    and payment_status in ('belum', 'menunggu_verifikasi')
    and player_id is null
    and admin_note = ''
    and registration_fee = (
      select settings.registration_fee
      from public.site_settings settings
      where settings.id = true
    )
    and photo_path is not null
    and private.ppdb_object_exists(id, photo_path)
    and document_path is not null
    and private.ppdb_object_exists(id, document_path)
    and (
      (
        payment_method = 'langsung'
        and payment_status = 'belum'
        and payment_proof_path is null
      )
      or
      (
        payment_method = 'transfer'
        and payment_status = 'menunggu_verifikasi'
        and payment_proof_path is not null
        and private.ppdb_object_exists(id, payment_proof_path)
      )
    )
  );

create or replace function public.ppdb_attach_proof(_code text, _birth_date date, _path text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  _id uuid;
begin
  select id into _id
  from public.ppdb_applications
  where reg_code = upper(trim(_code))
    and birth_date = _birth_date
    and status = 'baru'
    and payment_status <> 'lunas';

  if _id is null then return false; end if;
  if not private.ppdb_object_exists(_id, _path) then return false; end if;

  update public.ppdb_applications
  set payment_proof_path = _path,
      payment_status = 'menunggu_verifikasi',
      payment_method = 'transfer'
  where id = _id;
  return true;
end;
$$;

revoke execute on function public.ppdb_attach_proof(text, date, text) from public;
revoke execute on function public.ppdb_attach_proof(text, date, text) from anon;
grant execute on function public.ppdb_attach_proof(text, date, text) to anon, authenticated, service_role;

drop function if exists public.ppdb_status(text, date);
create function public.ppdb_status(_code text, _birth_date date)
returns table (
  reg_code text,
  child_name text,
  status text,
  payment_status text,
  payment_method text,
  created_at timestamptz,
  registration_fee integer
)
language sql
stable
security definer
set search_path = ''
as $$
  select a.reg_code,
         a.child_name,
         a.status,
         a.payment_status,
         a.payment_method,
         a.created_at,
         a.registration_fee
  from public.ppdb_applications a
  where a.reg_code = upper(trim(_code))
    and a.birth_date = _birth_date;
$$;

revoke execute on function public.ppdb_status(text, date) from public;
revoke execute on function public.ppdb_status(text, date) from anon;
grant execute on function public.ppdb_status(text, date) to anon, authenticated, service_role;

create or replace function public.my_child_training_group_ids()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select p.training_group_id
  from public.players p
  join public.parent_players pp on pp.player_id = p.id
  where pp.parent_id = (select auth.uid())
    and p.training_group_id is not null;
$$;

revoke execute on function public.my_child_training_group_ids() from public, anon;
grant execute on function public.my_child_training_group_ids() to authenticated, service_role;

drop policy if exists "sessions select" on public.training_sessions;
create policy "sessions select"
  on public.training_sessions
  for select
  to authenticated
  using (
    (select public.has_role((select auth.uid()), 'admin'))
    or age_group_id in (select public.my_group_ids())
    or training_group_id in (select public.my_training_group_ids())
    or (
      age_group_id in (select public.my_child_group_ids())
      and (
        training_group_id is null
        or training_group_id in (select public.my_child_training_group_ids())
      )
    )
  );

create or replace function public.public_coaches()
returns table (
  id uuid,
  full_name text,
  age_group_names text[],
  training_group_names text[]
)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id,
         p.full_name,
         coalesce(array_agg(distinct ag.name) filter (where ag.name is not null), array[]::text[]),
         coalesce(array_agg(distinct tg.name) filter (where tg.name is not null), array[]::text[])
  from public.profiles p
  join public.user_roles ur on ur.user_id = p.id and ur.role = 'pelatih'
  left join public.coach_groups cg on cg.coach_id = p.id
  left join public.age_groups ag on ag.id = cg.age_group_id
  left join public.coach_training_groups ctg on ctg.coach_id = p.id
  left join public.training_groups tg on tg.id = ctg.training_group_id
  where p.status = 'active'
  group by p.id, p.full_name
  order by p.full_name;
$$;

revoke execute on function public.public_coaches() from public;
revoke execute on function public.public_coaches() from anon;
revoke execute on function public.public_coaches() from authenticated;
grant execute on function public.public_coaches() to anon, authenticated, service_role;
