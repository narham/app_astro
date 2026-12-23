begin;
select plan(11);

insert into auth.users (id, aud, role, email, encrypted_password, email_confirmed_at)
values
	('41000000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'coach-a-attendance@example.test', '', now()),
	('41000000-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'coach-b-attendance@example.test', '', now()),
	('41000000-0000-0000-0000-000000000003', 'authenticated', 'authenticated', 'admin-attendance@example.test', '', now()),
	('41000000-0000-0000-0000-000000000004', 'authenticated', 'authenticated', 'parent-attendance@example.test', '', now());

insert into public.user_roles (user_id, role)
values
	('41000000-0000-0000-0000-000000000001', 'pelatih'),
	('41000000-0000-0000-0000-000000000002', 'pelatih'),
	('41000000-0000-0000-0000-000000000003', 'admin'),
	('41000000-0000-0000-0000-000000000004', 'orang_tua');

insert into public.age_groups (id, name)
values ('42000000-0000-0000-0000-000000000001', 'Absensi RLS U-10');

insert into public.training_groups (id, age_group_id, name)
values
	('43000000-0000-0000-0000-000000000001', '42000000-0000-0000-0000-000000000001', 'Absensi Grup A'),
	('43000000-0000-0000-0000-000000000002', '42000000-0000-0000-0000-000000000001', 'Absensi Grup B');

insert into public.coach_training_groups (coach_id, training_group_id)
values ('41000000-0000-0000-0000-000000000001', '43000000-0000-0000-0000-000000000001');

insert into public.players (id, full_name, birth_date, age_group_id, training_group_id)
values
	('44000000-0000-0000-0000-000000000001', 'Pemain Absensi A', '2016-01-01', '42000000-0000-0000-0000-000000000001', '43000000-0000-0000-0000-000000000001'),
	('44000000-0000-0000-0000-000000000002', 'Pemain Absensi B', '2016-01-01', '42000000-0000-0000-0000-000000000001', '43000000-0000-0000-0000-000000000002');

insert into public.parent_players (parent_id, player_id)
values ('41000000-0000-0000-0000-000000000004', '44000000-0000-0000-0000-000000000001');

insert into public.training_sessions (id, age_group_id, training_group_id, session_date)
values
	('45000000-0000-0000-0000-000000000001', '42000000-0000-0000-0000-000000000001', '43000000-0000-0000-0000-000000000001', current_date),
	('45000000-0000-0000-0000-000000000002', '42000000-0000-0000-0000-000000000001', '43000000-0000-0000-0000-000000000002', current_date);

set local role authenticated;
set local request.jwt.claim.sub = '41000000-0000-0000-0000-000000000001';
select results_eq(
	$$insert into public.attendance (session_id, player_id, status, recorded_at, recorded_by)
		values (
			'45000000-0000-0000-0000-000000000001',
			'44000000-0000-0000-0000-000000000001',
			'hadir',
			now() + interval '1 year',
			'41000000-0000-0000-0000-000000000003'
		)
		returning recorded_by$$,
	$$select '41000000-0000-0000-0000-000000000001'::uuid$$,
	'an assigned coach records the scan and the database records its actor'
);
select ok(
	(
		select recorded_at between now() - interval '1 minute' and now() + interval '1 minute'
		from public.attendance
		where session_id = '45000000-0000-0000-0000-000000000001'
			and player_id = '44000000-0000-0000-0000-000000000001'
	),
	'the database replaces a client-supplied scan time'
);
select throws_ok(
	$$insert into public.attendance (session_id, player_id, status)
		values ('45000000-0000-0000-0000-000000000002', '44000000-0000-0000-0000-000000000002', 'hadir')$$,
	'42501', null,
	'a coach cannot scan a player from an unassigned training group'
);
select throws_ok(
	$$insert into public.attendance (session_id, player_id, status)
		values ('45000000-0000-0000-0000-000000000001', '44000000-0000-0000-0000-000000000001', 'izin')$$,
	'42501', null,
	'a scan cannot assign a non-present status'
);
select ok(
	not has_table_privilege('authenticated', 'public.attendance', 'update,delete'),
	'authenticated users cannot update or delete attendance'
);

set local request.jwt.claim.sub = '41000000-0000-0000-0000-000000000002';
select throws_ok(
	$$insert into public.attendance (session_id, player_id, status)
		values ('45000000-0000-0000-0000-000000000001', '44000000-0000-0000-0000-000000000001', 'hadir')$$,
	'42501', null,
	'a different coach cannot scan another coach group'
);

set local request.jwt.claim.sub = '41000000-0000-0000-0000-000000000003';
select results_eq(
	$$select player_id from public.attendance where session_id = '45000000-0000-0000-0000-000000000001'$$,
	$$select '44000000-0000-0000-0000-000000000001'::uuid$$,
	'admin can read attendance recap'
);
select throws_ok(
	$$insert into public.attendance (session_id, player_id, status)
		values ('45000000-0000-0000-0000-000000000001', '44000000-0000-0000-0000-000000000001', 'hadir')$$,
	'42501', null,
	'admin cannot record attendance'
);

set local request.jwt.claim.sub = '41000000-0000-0000-0000-000000000004';
select results_eq(
	$$select player_id from public.attendance where session_id = '45000000-0000-0000-0000-000000000001'$$,
	$$select '44000000-0000-0000-0000-000000000001'::uuid$$,
	'a parent can read their child attendance'
);
select throws_ok(
	$$insert into public.attendance (session_id, player_id, status)
		values ('45000000-0000-0000-0000-000000000001', '44000000-0000-0000-0000-000000000001', 'hadir')$$,
	'42501', null,
	'a parent cannot record attendance'
);
select is_empty(
	$$select player_id from public.attendance where session_id = '45000000-0000-0000-0000-000000000002'$$,
	'a parent cannot read another player attendance'
);

select * from finish();
rollback;