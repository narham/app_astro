begin;
select plan(6);

insert into auth.users (id, aud, role, email, encrypted_password, email_confirmed_at)
values
  ('61000000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'ppdb-coach@example.test', '', now()),
  ('61000000-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'ppdb-parent@example.test', '', now());

insert into public.user_roles (user_id, role)
values
  ('61000000-0000-0000-0000-000000000001', 'pelatih'),
  ('61000000-0000-0000-0000-000000000002', 'orang_tua');

insert into public.profiles (id, full_name, email, status)
values
  ('61000000-0000-0000-0000-000000000001', 'Pelatih Publik', 'ppdb-coach@example.test', 'active')
on conflict (id) do update set full_name = excluded.full_name, status = excluded.status;

insert into public.age_groups (id, name)
values ('62000000-0000-0000-0000-000000000001', 'PPDB Tes U-10');

insert into public.players (
  id, full_name, birth_date, age_group_id
) values (
  '63000000-0000-0000-0000-000000000001',
  'Anak PPDB Tes',
  '2016-01-01',
  '62000000-0000-0000-0000-000000000001'
);

insert into public.parent_players (parent_id, player_id)
values (
  '61000000-0000-0000-0000-000000000002',
  '63000000-0000-0000-0000-000000000001'
);

update public.site_settings set ppdb_open = false where id = true;
set local role anon;
select throws_ok(
  $$insert into public.ppdb_applications (
      id, reg_code, child_name, birth_date, birth_place, gender, position,
      school, address, parent_name, parent_email, parent_phone,
      payment_method, payment_status, photo_path, document_path
    ) values (
      '64000000-0000-0000-0000-000000000001', 'PPDB-TEST-CLOSED', 'Calon Tes', '2016-02-02',
      'Makassar', 'L', 'Gelandang', 'SD Tes', 'Makassar', 'Orang Tua Tes',
      'parent@example.test', '081234567890', 'langsung', 'belum',
      'ppdb/64000000-0000-0000-0000-000000000001/pasfoto-1.jpg',
      'ppdb/64000000-0000-0000-0000-000000000001/dokumen-1.pdf'
    )$$,
  '42501',
  null,
  'public insert is rejected while PPDB is closed'
);

update public.site_settings set ppdb_open = true where id = true;
select throws_ok(
  $$insert into public.ppdb_applications (
      id, reg_code, child_name, birth_date, birth_place, gender,
      parent_name, parent_email, parent_phone, payment_method, payment_status
    ) values (
      '64000000-0000-0000-0000-000000000002', 'PPDB-TEST-NODOC', 'Calon Tes 2', '2016-02-03',
      'Makassar', 'P', 'Orang Tua Tes', 'parent2@example.test', '081234567891',
      'langsung', 'belum'
    )$$,
  '42501',
  null,
  'public insert requires photo and birth document'
);

set local role authenticated;
set local request.jwt.claim.sub = '61000000-0000-0000-0000-000000000002';
select ok(
  has_function_privilege('authenticated', 'public.my_child_training_group_ids()', 'execute'),
  'parents have execute access to their child training group helper'
);

select is(
  (select count(*)::integer from public.public_coaches()),
  1,
  'public coaches RPC exposes active coach data'
);

select ok(
  not exists (
    select 1
    from pg_proc
    where oid = 'public.ppdb_status(text,date)'::regprocedure
      and pg_get_function_result(oid) like '%admin_note%'
  ),
  'public PPDB status RPC no longer exposes admin_note'
);

insert into public.ppdb_applications (
  id, reg_code, child_name, birth_date, parent_name, parent_email, parent_phone,
  payment_method, payment_status, registration_fee
) values (
  '64000000-0000-0000-0000-000000000003', 'PPDB-TEST-PROOF', 'Calon Tes Proof', '2016-02-04',
  'Orang Tua Proof', 'proof@example.test', '081234567892', 'transfer', 'belum',
  (select registration_fee from public.site_settings where id = true)
);

select ok(
  not public.ppdb_attach_proof('PPDB-TEST-PROOF', '2016-02-04', 'ppdb/64000000-0000-0000-0000-000000000003/bukti-transfer-1.pdf'),
  'proof attachment rejects a path whose object does not exist'
);

select * from finish();
rollback;
