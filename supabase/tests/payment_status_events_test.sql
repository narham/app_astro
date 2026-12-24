begin;
select plan(14);

insert into auth.users (id, aud, role, email, encrypted_password, email_confirmed_at)
values
  ('51000000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'admin-payments@example.test', '', now()),
  ('51000000-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'parent-payments@example.test', '', now());

insert into public.user_roles (user_id, role)
values
  ('51000000-0000-0000-0000-000000000001', 'admin'),
  ('51000000-0000-0000-0000-000000000002', 'orang_tua');

insert into public.age_groups (id, name)
values ('52000000-0000-0000-0000-000000000001', 'Audit Pembayaran U-10');

insert into public.players (id, full_name, birth_date, age_group_id)
values ('53000000-0000-0000-0000-000000000001', 'Pemain Audit', '2016-01-01', '52000000-0000-0000-0000-000000000001');

insert into public.fee_invoices (id, player_id, period, amount)
values ('54000000-0000-0000-0000-000000000001', '53000000-0000-0000-0000-000000000001', '2026-12-01', 150000);

insert into public.ppdb_applications (
  id, reg_code, child_name, birth_date, parent_name, parent_email, parent_phone, registration_fee
)
values (
  '55000000-0000-0000-0000-000000000001', 'PPDB-2026-AUDIT01', 'Calon Audit', '2016-02-01',
  'Orang Tua Audit', 'parent-payments@example.test', '081234567890', 250000
);

select is(
  (select count(*)::integer from public.payment_status_events),
  2,
  'initial SPP and PPDB statuses are recorded'
);

set local role authenticated;
set local request.jwt.claim.sub = '51000000-0000-0000-0000-000000000001';

select is(
  (select count(*)::integer from public.payment_status_events),
  2,
  'admin can read payment status events'
);
select results_eq(
  $$update public.fee_invoices set status = 'lunas', paid_at = now()
    where id = '54000000-0000-0000-0000-000000000001' returning status$$,
  $$select 'lunas'::text$$,
  'admin can update an SPP payment'
);
select results_eq(
  $$update public.ppdb_applications set payment_status = 'lunas'
    where id = '55000000-0000-0000-0000-000000000001' returning payment_status$$,
  $$select 'lunas'::text$$,
  'admin can update a PPDB payment'
);
select results_eq(
  $$select actor_id from public.payment_status_events
    where entity_type = 'fee_invoice' and status_after = 'lunas'$$,
  $$select '51000000-0000-0000-0000-000000000001'::uuid$$,
  'SPP payment event records its admin actor'
);
select results_eq(
  $$select actor_id from public.payment_status_events
    where entity_type = 'ppdb_application' and status_after = 'lunas'$$,
  $$select '51000000-0000-0000-0000-000000000001'::uuid$$,
  'PPDB payment event records its admin actor'
);
select is(
  (select count(*)::integer from public.payment_status_events),
  4,
  'both payment transitions are recorded'
);
update public.fee_invoices set status = 'lunas'
where id = '54000000-0000-0000-0000-000000000001';
select is(
  (select count(*)::integer from public.payment_status_events),
  4,
  'unchanged payment status does not create a duplicate event'
);
select throws_ok(
  $$update public.site_settings set monthly_fee = -1 where id = true$$,
  '23514',
  null,
  'admin cannot configure a negative fee'
);

set local request.jwt.claim.sub = '51000000-0000-0000-0000-000000000002';
select is_empty(
  $$select id from public.payment_status_events$$,
  'parent cannot read payment status events'
);

set local role anon;
select results_eq(
  $$insert into public.ppdb_applications (
      id, reg_code, child_name, birth_date, parent_name, parent_email, parent_phone, registration_fee
    ) values (
      '55000000-0000-0000-0000-000000000002', 'PPDB-2026-AUDIT02', 'Calon Audit Kedua', '2016-03-01',
      'Orang Tua Audit', 'parent-payments@example.test', '081234567890',
      (select registration_fee + 1 from public.site_settings where id = true)
    ) returning registration_fee$$,
  $$select registration_fee from public.site_settings where id = true$$,
  'database replaces a client-supplied PPDB fee with the official fee'
);
select results_eq(
  $$insert into public.ppdb_applications (
      id, reg_code, child_name, birth_date, parent_name, parent_email, parent_phone, registration_fee
    ) values (
      '55000000-0000-0000-0000-000000000003', 'PPDB-2026-AUDIT03', 'Calon Audit Ketiga', '2016-04-01',
      'Orang Tua Audit', 'parent-payments@example.test', '081234567890',
      (select registration_fee from public.site_settings where id = true)
    ) returning registration_fee$$,
  $$select registration_fee from public.site_settings where id = true$$,
  'public registration can use the official fee'
);
select throws_ok(
  $$select id from public.payment_status_events$$,
  '42501',
  null,
  'anonymous users cannot read payment status events'
);
select ok(
  not has_table_privilege('authenticated', 'public.payment_status_events', 'insert,update,delete'),
  'authenticated users have no direct write access to payment status events'
);

select * from finish();
rollback;