begin;
select plan(7);

insert into auth.users (id, aud, role, email, encrypted_password, email_confirmed_at)
values
  ('31000000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'lineup-coach-a@example.test', '', now()),
  ('31000000-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'lineup-coach-b@example.test', '', now());

insert into public.user_roles (user_id, role)
values
  ('31000000-0000-0000-0000-000000000001', 'pelatih'),
  ('31000000-0000-0000-0000-000000000002', 'pelatih');

insert into public.age_groups (id, name)
values
  ('32000000-0000-0000-0000-000000000001', 'Lineup U-10'),
  ('32000000-0000-0000-0000-000000000002', 'Lineup U-12');

insert into public.coach_groups (coach_id, age_group_id)
values ('31000000-0000-0000-0000-000000000001', '32000000-0000-0000-0000-000000000001');

insert into public.players (id, full_name, birth_date, age_group_id)
values
  ('33000000-0000-0000-0000-000000000001', 'Lineup Player U-10', '2016-01-01', '32000000-0000-0000-0000-000000000001'),
  ('33000000-0000-0000-0000-000000000002', 'Lineup Player U-12', '2014-01-01', '32000000-0000-0000-0000-000000000002');

insert into public.matches (id, age_group_id, match_date, kickoff_time, type, opponent)
values ('34000000-0000-0000-0000-000000000001', '32000000-0000-0000-0000-000000000001', '2026-12-24', '16:00', 'resmi', 'Lineup Opponent');

insert into public.match_lineups (match_id, player_id, role)
values ('34000000-0000-0000-0000-000000000001', '33000000-0000-0000-0000-000000000001', 'inti');
insert into public.match_coaches (match_id, coach_id, role)
values ('34000000-0000-0000-0000-000000000001', '31000000-0000-0000-0000-000000000001', 'asisten');

select is(
  has_function_privilege('anon', 'public.replace_match_lineup(uuid,jsonb,jsonb)', 'execute'),
  false,
  'anonymous users cannot execute lineup replacement'
);
select is(
  has_function_privilege('authenticated', 'public.replace_match_lineup(uuid,jsonb,jsonb)', 'execute'),
  true,
  'authenticated users can execute lineup replacement subject to RLS'
);

set local role authenticated;
set local request.jwt.claim.sub = '31000000-0000-0000-0000-000000000001';
select public.replace_match_lineup(
  '34000000-0000-0000-0000-000000000001',
  '[{"player_id":"33000000-0000-0000-0000-000000000001","role":"cadangan","position":"Bek","is_captain":false,"goals":0,"assists":0}]'::jsonb,
  '[{"coach_id":"31000000-0000-0000-0000-000000000001","role":"pelatih_kepala"}]'::jsonb
);
select results_eq(
  $$select role from public.match_lineups where match_id = '34000000-0000-0000-0000-000000000001' and player_id = '33000000-0000-0000-0000-000000000001'$$,
  $$values ('cadangan'::text)$$,
  'an assigned coach can atomically replace an authorized lineup'
);
select results_eq(
  $$select role from public.match_coaches where match_id = '34000000-0000-0000-0000-000000000001' and coach_id = '31000000-0000-0000-0000-000000000001'$$,
  $$values ('pelatih_kepala'::text)$$,
  'the lineup RPC also updates assigned coach roles'
);
select throws_ok(
  $$select public.replace_match_lineup(
    '34000000-0000-0000-0000-000000000001',
    '[{"player_id":"33000000-0000-0000-0000-000000000001","role":"inti","position":"Penyerang","is_captain":false,"goals":1,"assists":0}]'::jsonb,
    '[{"coach_id":"31000000-0000-0000-0000-000000000002","role":"asisten"}]'::jsonb
  )$$,
  '42501',
  null,
  'RLS rejects a coach outside the match group'
);
select results_eq(
  $$select role from public.match_lineups where match_id = '34000000-0000-0000-0000-000000000001' and player_id = '33000000-0000-0000-0000-000000000001'$$,
  $$values ('cadangan'::text)$$,
  'a failed coach assignment rolls back earlier player changes'
);
select results_eq(
  $$select role from public.match_coaches where match_id = '34000000-0000-0000-0000-000000000001' and coach_id = '31000000-0000-0000-0000-000000000001'$$,
  $$values ('pelatih_kepala'::text)$$,
  'a failed coach assignment preserves the previous coach lineup'
);

select * from finish();
rollback;