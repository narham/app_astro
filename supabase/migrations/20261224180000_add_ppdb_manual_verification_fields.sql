alter table public.ppdb_applications
  add column if not exists nickname text not null default '',
  add column if not exists school_address text not null default '',
  add column if not exists school_grade text not null default '',
  add column if not exists height_cm numeric(5,2),
  add column if not exists weight_kg numeric(5,2),
  add column if not exists blood_type text not null default '',
  add column if not exists medical_history text not null default '',
  add column if not exists parent_occupation text not null default '';

alter table public.ppdb_applications
  add constraint ppdb_applications_height_positive
    check (height_cm is null or height_cm > 0),
  add constraint ppdb_applications_weight_positive
    check (weight_kg is null or weight_kg > 0);
