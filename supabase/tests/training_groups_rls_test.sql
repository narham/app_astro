begin;
select plan(9);

insert into auth.users (id, aud, role, email, encrypted_password, email_confirmed_at)
values
	('11000000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'coach-a-training@example.test', '', now()),
	('11000000-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'coach-b-training@example.test', '', now()),
	('11000000-0000-0000-0000-000000000003', 'authenticated', 'authenticated', 'admin-training@example.test', '', now());

insert into public.user_roles (user_id, role)
values
	('11000000-0000-0000-0000-000000000001', 'pelatih'),
	('11000000-0000-0000-0000-000000000002', 'pelatih'),
	('11000000-0000-0000-0000-000000000003', 'admin');

insert into public.age_groups (id, name)
values ('21000000-0000-0000-0000-000000000001', 'RLS Hibrida U-10');

insert into public.training_groups (id, age_group_id, name)
values
	('22000000-0000-0000-0000-000000000001', '21000000-0000-0000-0000-000000000001', 'Grup A'),
	('22000000-0000-0000-0000-000000000002', '21000000-0000-0000-0000-000000000001', 'Grup B');

insert into public.coach_training_groups (coach_id, training_group_id)
values ('11000000-0000-0000-0000-000000000001', '22000000-0000-0000-0000-000000000001');

insert into public.players (id, full_name, birth_date, age_group_id, training_group_id)
values
	('23000000-0000-0000-0000-000000000001', 'Pemain Grup A', '2016-01-01', '21000000-0000-0000-0000-000000000001', '22000000-0000-0000-0000-000000000001'),
	('23000000-0000-0000-0000-000000000002', 'Pemain Grup B', '2016-01-01', '21000000-0000-0000-0000-000000000001', '22000000-0000-0000-0000-000000000002');

set local role authenticated;
set local request.jwt.claim.sub = '11000000-0000-0000-0000-000000000001';

select results_eq(
	$$select name from public.training_groups where id = '22000000-0000-0000-0000-000000000001'$$,
	$$select 'Grup A'::text$$,
	'a coach can read their assigned training group'
);
select results_eq(
	$$select public.my_match_age_group_ids()$$,
	$$select '21000000-0000-0000-0000-000000000001'::uuid$$,
	'a training group coach receives the parent age category for match access'
);
select is_empty(
	$$select id from public.training_groups where id = '22000000-0000-0000-0000-000000000002'$$,
	'a coach cannot read an unassigned training group'
);
select results_eq(
	$$select full_name from public.players where id = '23000000-0000-0000-0000-000000000001'$$,
	$$select 'Pemain Grup A'::text$$,
	'a coach can read players in their training group'
);
select is_empty(
	$$select id from public.players where id = '23000000-0000-0000-0000-000000000002'$$,
	'a coach cannot read players in another training group of the same age category'
);
select results_eq(
	$$insert into public.training_sessions (id, age_group_id, training_group_id, session_date, start_time, end_time, location)
		values ('24000000-0000-0000-0000-000000000001', '21000000-0000-0000-0000-000000000001', '22000000-0000-0000-0000-000000000001', '2026-12-24', '16:00', '17:30', 'Lapangan A')
		returning training_group_id$$,
	$$select '22000000-0000-0000-0000-000000000001'::uuid$$,
	'an assigned coach can create a session for their training group'
);
select throws_ok(
	$$insert into public.training_sessions (id, age_group_id, training_group_id, session_date, start_time, end_time, location)
		values ('24000000-0000-0000-0000-000000000002', '21000000-0000-0000-0000-000000000001', '22000000-0000-0000-0000-000000000002', '2026-12-24', '16:00', '17:30', 'Lapangan B')$$,
	'42501',
	null,
	'a coach cannot create a session for another training group'
);
select throws_ok(
	$$insert into public.training_groups (age_group_id, name)
		values ('21000000-0000-0000-0000-000000000001', 'Grup terlarang')$$,
	'42501',
	null,
	'a coach cannot create training groups'
);

set local request.jwt.claim.sub = '11000000-0000-0000-0000-000000000003';
select results_eq(
	$$insert into public.training_groups (age_group_id, name)
		values ('21000000-0000-0000-0000-000000000001', 'Grup Admin')
		returning name$$,
	$$select 'Grup Admin'::text$$,
	'an admin can create a training group'
);

select * from finish();
rollback;