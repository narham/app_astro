create type public.app_role as enum ('admin', 'pelatih', 'orang_tua');

-- ============ profiles & roles ============
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  phone text not null default '',
  email text not null default '',
  status text not null default 'pending' check (status in ('pending','active','rejected')),
  created_at timestamptz not null default now()
);
grant select on public.profiles to authenticated;
grant update (full_name, phone) on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.app_role not null,
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;
revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;

create policy "profiles select own or admin" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));
create policy "profiles update own" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy "user_roles select own or admin" on public.user_roles for select to authenticated
  using (user_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));

create table public.admin_invites (email text primary key);
grant all on public.admin_invites to service_role;
alter table public.admin_invites enable row level security;
insert into public.admin_invites (email) values ('putriayna49@gmail.com');

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name, phone, email)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', ''), coalesce(new.raw_user_meta_data->>'phone', ''), coalesce(new.email, ''))
  on conflict (id) do nothing;
  if new.email_confirmed_at is not null and exists (select 1 from public.admin_invites where lower(email) = lower(new.email)) then
    insert into public.user_roles (user_id, role) values (new.id, 'admin') on conflict (user_id, role) do nothing;
    update public.profiles set status = 'active' where id = new.id;
  end if;
  return new;
end;
$$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();
create trigger on_auth_user_confirmed after update of email_confirmed_at on auth.users
  for each row when (old.email_confirmed_at is null and new.email_confirmed_at is not null)
  execute function public.handle_new_user();

-- ============ core tables ============
create table public.age_groups (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  description text not null default '',
  sort_order int not null default 0
);
create table public.players (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  birth_date date not null,
  birth_place text not null default '',
  gender text not null default 'L' check (gender in ('L','P')),
  position text not null default '',
  jersey_number int,
  photo_path text,
  age_group_id uuid references public.age_groups(id) on delete set null,
  address text not null default '',
  school text not null default '',
  status text not null default 'aktif' check (status in ('aktif','nonaktif')),
  joined_at date not null default current_date,
  created_at timestamptz not null default now()
);
create index players_age_group_id_idx on public.players (age_group_id);
create table public.parent_players (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid not null references public.profiles(id) on delete cascade,
  player_id uuid not null references public.players(id) on delete cascade,
  unique (parent_id, player_id)
);
create index parent_players_player_id_idx on public.parent_players (player_id);
create table public.coach_groups (
  id uuid primary key default gen_random_uuid(),
  coach_id uuid not null references public.profiles(id) on delete cascade,
  age_group_id uuid not null references public.age_groups(id) on delete cascade,
  unique (coach_id, age_group_id)
);
create index coach_groups_age_group_id_idx on public.coach_groups (age_group_id);
create table public.training_sessions (
  id uuid primary key default gen_random_uuid(),
  age_group_id uuid not null references public.age_groups(id) on delete cascade,
  session_date date not null,
  start_time time not null default '16:00',
  end_time time not null default '17:30',
  location text not null default '',
  topic text not null default '',
  created_by uuid,
  created_at timestamptz not null default now()
);
create index training_sessions_group_date_idx on public.training_sessions (age_group_id, session_date desc);
create table public.attendance (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.training_sessions(id) on delete cascade,
  player_id uuid not null references public.players(id) on delete cascade,
  status text not null check (status in ('hadir','izin','sakit','alpa')),
  note text not null default '',
  unique (session_id, player_id)
);
create index attendance_player_id_idx on public.attendance (player_id);
create table public.assessments (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references public.players(id) on delete cascade,
  period text not null,
  teknik int not null check (teknik between 0 and 100),
  fisik int not null check (fisik between 0 and 100),
  taktik int not null check (taktik between 0 and 100),
  sikap int not null check (sikap between 0 and 100),
  note text not null default '',
  coach_id uuid,
  created_at timestamptz not null default now()
);
create index assessments_player_idx on public.assessments (player_id, created_at desc);
create table public.fee_invoices (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references public.players(id) on delete cascade,
  period date not null,
  amount int not null check (amount >= 0),
  status text not null default 'belum_bayar' check (status in ('belum_bayar','menunggu_verifikasi','lunas')),
  proof_path text,
  paid_at timestamptz,
  note text not null default '',
  created_at timestamptz not null default now(),
  unique (player_id, period)
);
create index fee_invoices_period_idx on public.fee_invoices (period desc);
create table public.ppdb_applications (
  id uuid primary key default gen_random_uuid(),
  reg_code text not null unique,
  child_name text not null,
  birth_date date not null,
  birth_place text not null default '',
  gender text not null default 'L' check (gender in ('L','P')),
  position text not null default '',
  school text not null default '',
  address text not null default '',
  parent_name text not null,
  parent_email text not null,
  parent_phone text not null,
  photo_path text,
  document_path text,
  payment_method text not null default 'transfer' check (payment_method in ('transfer','langsung')),
  payment_proof_path text,
  payment_status text not null default 'belum' check (payment_status in ('belum','menunggu_verifikasi','lunas')),
  status text not null default 'baru' check (status in ('baru','diterima','ditolak')),
  admin_note text not null default '',
  player_id uuid references public.players(id) on delete set null,
  created_at timestamptz not null default now()
);
create index ppdb_applications_created_idx on public.ppdb_applications (created_at desc);
create index ppdb_applications_player_id_idx on public.ppdb_applications (player_id);
create table public.posts (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  slug text not null unique,
  excerpt text not null default '',
  content text not null default '',
  cover_url text,
  published boolean not null default false,
  published_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index posts_published_idx on public.posts (published, published_at desc);
create table public.gallery_albums (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null default '',
  event_date date not null default current_date,
  cover_url text,
  created_at timestamptz not null default now()
);
create table public.gallery_photos (
  id uuid primary key default gen_random_uuid(),
  album_id uuid not null references public.gallery_albums(id) on delete cascade,
  url text not null,
  path text,
  caption text not null default '',
  created_at timestamptz not null default now()
);
create index gallery_photos_album_idx on public.gallery_photos (album_id, created_at);
create table public.site_settings (
  id boolean primary key default true check (id),
  name text not null default 'SSB Astro M.E Makassar',
  tagline text not null default '',
  about text not null default '',
  vision text not null default '',
  mission text not null default '',
  address text not null default '',
  phone text not null default '',
  email text not null default '',
  bank_info text not null default '',
  registration_fee int not null default 0,
  monthly_fee int not null default 0,
  ppdb_open boolean not null default true
);

-- ============ helper functions ============
create or replace function public.my_player_ids() returns setof uuid
language sql stable security definer set search_path = public as $$
  select player_id from public.parent_players where parent_id = auth.uid()
$$;
create or replace function public.my_group_ids() returns setof uuid
language sql stable security definer set search_path = public as $$
  select age_group_id from public.coach_groups where coach_id = auth.uid()
$$;
create or replace function public.coach_player_ids() returns setof uuid
language sql stable security definer set search_path = public as $$
  select p.id from public.players p where p.age_group_id in (select age_group_id from public.coach_groups where coach_id = auth.uid())
$$;
create or replace function public.my_child_group_ids() returns setof uuid
language sql stable security definer set search_path = public as $$
  select p.age_group_id from public.players p where p.id in (select player_id from public.parent_players where parent_id = auth.uid())
$$;
revoke execute on function public.my_player_ids(), public.my_group_ids(), public.coach_player_ids(), public.my_child_group_ids() from public, anon;
grant execute on function public.my_player_ids(), public.my_group_ids(), public.coach_player_ids(), public.my_child_group_ids() to authenticated, service_role;

-- ============ grants ============
grant select on public.age_groups, public.posts, public.gallery_albums, public.gallery_photos, public.site_settings to anon;
grant select, insert, update, delete on public.age_groups, public.players, public.parent_players, public.coach_groups,
  public.training_sessions, public.attendance, public.assessments, public.fee_invoices, public.ppdb_applications,
  public.posts, public.gallery_albums, public.gallery_photos, public.site_settings to authenticated;
grant insert on public.ppdb_applications to anon;
grant all on public.age_groups, public.players, public.parent_players, public.coach_groups,
  public.training_sessions, public.attendance, public.assessments, public.fee_invoices, public.ppdb_applications,
  public.posts, public.gallery_albums, public.gallery_photos, public.site_settings to service_role;

alter table public.age_groups enable row level security;
alter table public.players enable row level security;
alter table public.parent_players enable row level security;
alter table public.coach_groups enable row level security;
alter table public.training_sessions enable row level security;
alter table public.attendance enable row level security;
alter table public.assessments enable row level security;
alter table public.fee_invoices enable row level security;
alter table public.ppdb_applications enable row level security;
alter table public.posts enable row level security;
alter table public.gallery_albums enable row level security;
alter table public.gallery_photos enable row level security;
alter table public.site_settings enable row level security;

-- ============ policies: public content ============
create policy "age_groups anon read" on public.age_groups for select to anon using (true);
create policy "age_groups auth read" on public.age_groups for select to authenticated using (true);
create policy "age_groups admin insert" on public.age_groups for insert to authenticated with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "age_groups admin update" on public.age_groups for update to authenticated using ((select public.has_role((select auth.uid()), 'admin'))) with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "age_groups admin delete" on public.age_groups for delete to authenticated using ((select public.has_role((select auth.uid()), 'admin')));

create policy "posts anon read" on public.posts for select to anon using (published);
create policy "posts auth read" on public.posts for select to authenticated using (published or (select public.has_role((select auth.uid()), 'admin')));
create policy "posts admin insert" on public.posts for insert to authenticated with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "posts admin update" on public.posts for update to authenticated using ((select public.has_role((select auth.uid()), 'admin'))) with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "posts admin delete" on public.posts for delete to authenticated using ((select public.has_role((select auth.uid()), 'admin')));

create policy "albums anon read" on public.gallery_albums for select to anon using (true);
create policy "albums auth read" on public.gallery_albums for select to authenticated using (true);
create policy "albums admin insert" on public.gallery_albums for insert to authenticated with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "albums admin update" on public.gallery_albums for update to authenticated using ((select public.has_role((select auth.uid()), 'admin'))) with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "albums admin delete" on public.gallery_albums for delete to authenticated using ((select public.has_role((select auth.uid()), 'admin')));

create policy "photos anon read" on public.gallery_photos for select to anon using (true);
create policy "photos auth read" on public.gallery_photos for select to authenticated using (true);
create policy "photos admin insert" on public.gallery_photos for insert to authenticated with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "photos admin update" on public.gallery_photos for update to authenticated using ((select public.has_role((select auth.uid()), 'admin'))) with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "photos admin delete" on public.gallery_photos for delete to authenticated using ((select public.has_role((select auth.uid()), 'admin')));

create policy "settings anon read" on public.site_settings for select to anon using (true);
create policy "settings auth read" on public.site_settings for select to authenticated using (true);
create policy "settings admin update" on public.site_settings for update to authenticated using ((select public.has_role((select auth.uid()), 'admin'))) with check ((select public.has_role((select auth.uid()), 'admin')));

-- ============ policies: internal ============
create policy "players select" on public.players for select to authenticated using (
  (select public.has_role((select auth.uid()), 'admin'))
  or age_group_id in (select public.my_group_ids())
  or id in (select public.my_player_ids()));
create policy "players admin insert" on public.players for insert to authenticated with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "players admin update" on public.players for update to authenticated using ((select public.has_role((select auth.uid()), 'admin'))) with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "players admin delete" on public.players for delete to authenticated using ((select public.has_role((select auth.uid()), 'admin')));

create policy "parent_players select" on public.parent_players for select to authenticated using (parent_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));
create policy "parent_players admin insert" on public.parent_players for insert to authenticated with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "parent_players admin delete" on public.parent_players for delete to authenticated using ((select public.has_role((select auth.uid()), 'admin')));

create policy "coach_groups select" on public.coach_groups for select to authenticated using (coach_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));
create policy "coach_groups admin insert" on public.coach_groups for insert to authenticated with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "coach_groups admin delete" on public.coach_groups for delete to authenticated using ((select public.has_role((select auth.uid()), 'admin')));

create policy "sessions select" on public.training_sessions for select to authenticated using (
  (select public.has_role((select auth.uid()), 'admin'))
  or age_group_id in (select public.my_group_ids())
  or age_group_id in (select public.my_child_group_ids()));
create policy "sessions insert" on public.training_sessions for insert to authenticated with check (
  (select public.has_role((select auth.uid()), 'admin')) or age_group_id in (select public.my_group_ids()));
create policy "sessions update" on public.training_sessions for update to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')) or age_group_id in (select public.my_group_ids()))
  with check ((select public.has_role((select auth.uid()), 'admin')) or age_group_id in (select public.my_group_ids()));
create policy "sessions delete" on public.training_sessions for delete to authenticated using (
  (select public.has_role((select auth.uid()), 'admin')) or age_group_id in (select public.my_group_ids()));

create policy "attendance select" on public.attendance for select to authenticated using (
  (select public.has_role((select auth.uid()), 'admin'))
  or player_id in (select public.coach_player_ids())
  or player_id in (select public.my_player_ids()));
create policy "attendance insert" on public.attendance for insert to authenticated with check (
  (select public.has_role((select auth.uid()), 'admin')) or player_id in (select public.coach_player_ids()));
create policy "attendance update" on public.attendance for update to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')) or player_id in (select public.coach_player_ids()))
  with check ((select public.has_role((select auth.uid()), 'admin')) or player_id in (select public.coach_player_ids()));
create policy "attendance delete" on public.attendance for delete to authenticated using (
  (select public.has_role((select auth.uid()), 'admin')) or player_id in (select public.coach_player_ids()));

create policy "assessments select" on public.assessments for select to authenticated using (
  (select public.has_role((select auth.uid()), 'admin'))
  or player_id in (select public.coach_player_ids())
  or player_id in (select public.my_player_ids()));
create policy "assessments insert" on public.assessments for insert to authenticated with check (
  (select public.has_role((select auth.uid()), 'admin')) or player_id in (select public.coach_player_ids()));
create policy "assessments update" on public.assessments for update to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')) or player_id in (select public.coach_player_ids()))
  with check ((select public.has_role((select auth.uid()), 'admin')) or player_id in (select public.coach_player_ids()));
create policy "assessments delete" on public.assessments for delete to authenticated using (
  (select public.has_role((select auth.uid()), 'admin')) or player_id in (select public.coach_player_ids()));

create policy "fees select" on public.fee_invoices for select to authenticated using (
  (select public.has_role((select auth.uid()), 'admin')) or player_id in (select public.my_player_ids()));
create policy "fees admin insert" on public.fee_invoices for insert to authenticated with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "fees admin update" on public.fee_invoices for update to authenticated using ((select public.has_role((select auth.uid()), 'admin'))) with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "fees admin delete" on public.fee_invoices for delete to authenticated using ((select public.has_role((select auth.uid()), 'admin')));

create policy "ppdb public insert" on public.ppdb_applications for insert to anon, authenticated with check (
  status = 'baru' and payment_status in ('belum','menunggu_verifikasi') and player_id is null and admin_note = '');
create policy "ppdb admin select" on public.ppdb_applications for select to authenticated using ((select public.has_role((select auth.uid()), 'admin')));
create policy "ppdb admin update" on public.ppdb_applications for update to authenticated using ((select public.has_role((select auth.uid()), 'admin'))) with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "ppdb admin delete" on public.ppdb_applications for delete to authenticated using ((select public.has_role((select auth.uid()), 'admin')));

-- ============ RPCs ============
create or replace function public.ppdb_status(_code text, _birth_date date)
returns table (reg_code text, child_name text, status text, payment_status text, payment_method text, admin_note text, created_at timestamptz)
language sql stable security definer set search_path = public as $$
  select a.reg_code, a.child_name, a.status, a.payment_status, a.payment_method, a.admin_note, a.created_at
  from public.ppdb_applications a
  where a.reg_code = upper(trim(_code)) and a.birth_date = _birth_date
$$;
grant execute on function public.ppdb_status(text, date) to anon, authenticated, service_role;

create or replace function public.ppdb_attach_proof(_code text, _birth_date date, _path text)
returns boolean language plpgsql security definer set search_path = public as $$
declare _id uuid;
begin
  select id into _id from public.ppdb_applications
   where reg_code = upper(trim(_code)) and birth_date = _birth_date and status = 'baru' and payment_status <> 'lunas';
  if _id is null then return false; end if;
  if _path not like 'ppdb/' || _id::text || '/%' then return false; end if;
  update public.ppdb_applications set payment_proof_path = _path, payment_status = 'menunggu_verifikasi', payment_method = 'transfer' where id = _id;
  return true;
end;
$$;
grant execute on function public.ppdb_attach_proof(text, date, text) to anon, authenticated, service_role;

create or replace function public.ppdb_app_id(_code text, _birth_date date)
returns uuid language sql stable security definer set search_path = public as $$
  select id from public.ppdb_applications where reg_code = upper(trim(_code)) and birth_date = _birth_date
$$;
grant execute on function public.ppdb_app_id(text, date) to anon, authenticated, service_role;

create or replace function public.submit_fee_proof(_invoice_id uuid, _path text)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if _path not like 'fees/' || _invoice_id::text || '/%' then return false; end if;
  update public.fee_invoices set proof_path = _path, status = 'menunggu_verifikasi'
   where id = _invoice_id and status <> 'lunas'
     and player_id in (select player_id from public.parent_players where parent_id = auth.uid());
  return found;
end;
$$;
revoke execute on function public.submit_fee_proof(uuid, text) from public, anon;
grant execute on function public.submit_fee_proof(uuid, text) to authenticated, service_role;

-- ============ storage policies ============
create policy "public-media admin insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'public-media' and (select public.has_role((select auth.uid()), 'admin')));
create policy "public-media admin update" on storage.objects for update to authenticated
  using (bucket_id = 'public-media' and (select public.has_role((select auth.uid()), 'admin')));
create policy "public-media admin delete" on storage.objects for delete to authenticated
  using (bucket_id = 'public-media' and (select public.has_role((select auth.uid()), 'admin')));
create policy "private-files ppdb upload anon" on storage.objects for insert to anon
  with check (bucket_id = 'private-files' and (storage.foldername(name))[1] = 'ppdb');
create policy "private-files upload auth" on storage.objects for insert to authenticated
  with check (bucket_id = 'private-files' and (
    (storage.foldername(name))[1] = 'ppdb'
    or (select public.has_role((select auth.uid()), 'admin'))
    or ((storage.foldername(name))[1] = 'fees' and (storage.foldername(name))[2] in (
      select f.id::text from public.fee_invoices f where f.player_id in (select public.my_player_ids())))));
create policy "private-files select" on storage.objects for select to authenticated
  using (bucket_id = 'private-files' and (
    (select public.has_role((select auth.uid()), 'admin'))
    or ((storage.foldername(name))[1] = 'players' and (storage.foldername(name))[2] in (
      select x::text from public.my_player_ids() x union select y::text from public.coach_player_ids() y))
    or ((storage.foldername(name))[1] = 'fees' and (storage.foldername(name))[2] in (
      select f.id::text from public.fee_invoices f where f.player_id in (select public.my_player_ids())))));
create policy "private-files admin update" on storage.objects for update to authenticated
  using (bucket_id = 'private-files' and (select public.has_role((select auth.uid()), 'admin')));
create policy "private-files admin delete" on storage.objects for delete to authenticated
  using (bucket_id = 'private-files' and (select public.has_role((select auth.uid()), 'admin')));

-- ============ seed ============
insert into public.age_groups (name, description, sort_order) values
  ('U-8', 'Usia 6-8 tahun: pengenalan bola dan kegembiraan bermain', 1),
  ('U-10', 'Usia 9-10 tahun: teknik dasar dan koordinasi', 2),
  ('U-12', 'Usia 11-12 tahun: teknik lanjutan dan kerja sama tim', 3),
  ('U-14', 'Usia 13-14 tahun: taktik dan fisik', 4),
  ('U-16', 'Usia 15-16 tahun: persiapan kompetisi', 5);
insert into public.site_settings (id, tagline, about, vision, mission, address, phone, email, bank_info, registration_fee, monthly_fee) values
  (true,
   'Membina pesepak bola muda Makassar yang berkarakter dan berprestasi',
   '[Contoh] SSB Astro M.E Makassar adalah sekolah sepak bola yang membina anak usia dini hingga remaja melalui latihan terprogram, pelatih berpengalaman, dan suasana yang menyenangkan.',
   '[Contoh] Menjadi sekolah sepak bola pilihan di Makassar yang melahirkan pemain berkarakter dan berprestasi.',
   '[Contoh] Menyelenggarakan latihan terprogram sesuai kelompok umur. Menanamkan disiplin, sportivitas, dan kerja sama. Membuka jalur kompetisi bagi setiap pemain.',
   '[Alamat SSB belum diisi]', '[Nomor telepon belum diisi]', '[Email belum diisi]',
   '[Nomor rekening belum diisi]', 0, 0);
insert into public.posts (title, slug, excerpt, content, published) values
  ('[Contoh] Pendaftaran pemain baru telah dibuka', 'contoh-pendaftaran-pemain-baru',
   'Ini berita contoh. Ganti dengan informasi resmi SSB melalui menu Berita.',
   'Ini berita contoh untuk menunjukkan tampilan halaman berita. Admin dapat mengubah atau menghapusnya melalui menu Berita di ruang internal.', true);