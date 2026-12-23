BEGIN;
SELECT plan(7);

insert into auth.users (id, aud, role, email, encrypted_password, email_confirmed_at)
values
	('10000000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'coach-rls@example.test', '', now()),
	('10000000-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'parent-rls@example.test', '', now()),
	('10000000-0000-0000-0000-000000000003', 'authenticated', 'authenticated', 'admin-rls@example.test', '', now());

insert into public.user_roles (user_id, role)
values
	('10000000-0000-0000-0000-000000000001', 'pelatih'),
	('10000000-0000-0000-0000-000000000002', 'orang_tua'),
	('10000000-0000-0000-0000-000000000003', 'admin');

insert into public.age_groups (id, name)
values
	('20000000-0000-0000-0000-000000000001', 'RLS Jadwal U-10'),
	('20000000-0000-0000-0000-000000000002', 'RLS Jadwal U-12');

insert into public.coach_groups (coach_id, age_group_id)
values
	('10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001'),
	('10000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000001');

set local role authenticated;
set local request.jwt.claim.sub = '10000000-0000-0000-0000-000000000001';
select results_eq(
	$$insert into public.training_sessions (id, age_group_id, session_date, start_time, end_time, location)
		values ('30000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', '2026-12-24', '16:00', '17:30', 'Lapangan U-10')
		returning age_group_id$$,
	$$select '20000000-0000-0000-0000-000000000001'::uuid$$,
	'an assigned coach can create a session for their group'
);
select throws_ok(
	$$insert into public.training_sessions (id, age_group_id, session_date, start_time, end_time, location)
		values ('30000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000002', '2026-12-24', '16:00', '17:30', 'Lapangan U-12')$$,
	'42501',
	null,
	'a coach cannot create a session for an unassigned group'
);

set local request.jwt.claim.sub = '10000000-0000-0000-0000-000000000002';
select throws_ok(
	$$insert into public.training_sessions (id, age_group_id, session_date, start_time, end_time, location)
		values ('30000000-0000-0000-0000-000000000003', '20000000-0000-0000-0000-000000000001', '2026-12-24', '16:00', '17:30', 'Lapangan U-10')$$,
	'42501',
	null,
	'a non-coach with an accidental group assignment cannot create a session'
);
select is_empty(
	$$update public.training_sessions set location = 'Tidak diizinkan'
		where id = '30000000-0000-0000-0000-000000000001' returning id$$,
	'a non-coach cannot update a session'
);
select is_empty(
	$$delete from public.training_sessions
		where id = '30000000-0000-0000-0000-000000000001' returning id$$,
	'a non-coach cannot delete a session'
);

set local request.jwt.claim.sub = '10000000-0000-0000-0000-000000000003';
select results_eq(
	$$insert into public.training_sessions (id, age_group_id, session_date, start_time, end_time, location)
		values ('30000000-0000-0000-0000-000000000004', '20000000-0000-0000-0000-000000000002', '2026-12-24', '16:00', '17:30', 'Lapangan U-12')
		returning age_group_id$$,
	$$select '20000000-0000-0000-0000-000000000002'::uuid$$,
	'an admin can create a session for any group'
);
select results_eq(
	$$select location from public.training_sessions where id = '30000000-0000-0000-0000-000000000001'$$,
	$$select 'Lapangan U-10'::text$$,
	'the denied non-coach writes leave the coach session unchanged'
);

SELECT * FROM finish();
ROLLBACK;
