alter table public.ppdb_applications
  alter column nickname set default '',
  alter column school_address set default '',
  alter column school_grade set default '',
  alter column blood_type set default '',
  alter column medical_history set default '',
  alter column parent_occupation set default '';

drop function if exists public.ppdb_status(text, date);
create function public.ppdb_status(_code text, _birth_date date)
returns table (
  reg_code text,
  child_name text,
  status text,
  payment_status text,
  payment_method text,
  created_at timestamptz,
  registration_fee integer,
  nickname text,
  school_address text,
  school_grade text,
  height_cm numeric,
  weight_kg numeric,
  blood_type text,
  medical_history text,
  parent_occupation text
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
         a.registration_fee,
         a.nickname,
         a.school_address,
         a.school_grade,
         a.height_cm,
         a.weight_kg,
         a.blood_type,
         a.medical_history,
         a.parent_occupation
  from public.ppdb_applications a
  where a.reg_code = upper(trim(_code))
    and a.birth_date = _birth_date;
$$;

revoke execute on function public.ppdb_status(text, date) from public, anon;
grant execute on function public.ppdb_status(text, date) to anon, authenticated, service_role;
