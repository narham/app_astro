alter table public.players
	add column public_photo_path text
	check (
		public_photo_path is null
		or (public_photo_path like 'players/%' and public_photo_path not like '%..%')
	);

create table public.matches (
	id uuid primary key default gen_random_uuid(),
	type text not null check (type in ('resmi', 'ujicoba')),
	competition text not null default '',
	opponent text not null,
	age_group_id uuid not null references public.age_groups(id) on delete restrict,
	match_date date not null,
	kickoff_time time not null,
	venue text not null default '',
	home_away text not null default 'kandang' check (home_away in ('kandang', 'tandang')),
	status text not null default 'dijadwalkan'
		check (status in ('dijadwalkan', 'selesai', 'batal')),
	our_score integer check (our_score is null or our_score >= 0),
	opponent_score integer check (opponent_score is null or opponent_score >= 0),
	note text not null default '',
	published boolean not null default false,
	created_by uuid references public.profiles(id) on delete set null,
	created_at timestamptz not null default now(),
	updated_at timestamptz not null default now()
);

create index matches_age_group_date_idx on public.matches (age_group_id, match_date, kickoff_time);
create index matches_public_date_idx on public.matches (match_date, kickoff_time)
	where published and status <> 'batal';

create table public.match_lineups (
	id uuid primary key default gen_random_uuid(),
	match_id uuid not null references public.matches(id) on delete cascade,
	player_id uuid not null references public.players(id) on delete cascade,
	role text not null check (role in ('inti', 'cadangan')),
	position text not null default '',
	is_captain boolean not null default false,
	goals integer not null default 0 check (goals >= 0),
	assists integer not null default 0 check (assists >= 0),
	created_at timestamptz not null default now(),
	unique (match_id, player_id)
);

create index match_lineups_player_match_idx on public.match_lineups (player_id, match_id);

create table public.match_coaches (
	id uuid primary key default gen_random_uuid(),
	match_id uuid not null references public.matches(id) on delete cascade,
	coach_id uuid not null references public.profiles(id) on delete cascade,
	role text not null check (role in ('pelatih_kepala', 'asisten', 'pelatih_kiper', 'ofisial')),
	created_at timestamptz not null default now(),
	unique (match_id, coach_id)
);

create index match_coaches_coach_match_idx on public.match_coaches (coach_id, match_id);

create or replace function public.group_coaches(_age_group_id uuid)
returns table (coach_id uuid, full_name text)
language sql stable security definer set search_path = '' as $$
	select p.id, p.full_name
	from public.coach_groups cg
	join public.user_roles ur on ur.user_id = cg.coach_id and ur.role = 'pelatih'
	join public.profiles p on p.id = cg.coach_id and p.status = 'active'
	where cg.age_group_id = _age_group_id
		and (
			(select public.has_role((select auth.uid()), 'admin'))
			or _age_group_id in (select public.my_group_ids())
		)
	order by p.full_name;
$$;
revoke all on function public.group_coaches(uuid) from public, anon;
grant execute on function public.group_coaches(uuid) to authenticated, service_role;

revoke all on public.matches, public.match_lineups, public.match_coaches from anon, authenticated;
grant select, insert, update, delete on public.matches, public.match_lineups, public.match_coaches to authenticated;
grant all on public.matches, public.match_lineups, public.match_coaches to service_role;

alter table public.matches enable row level security;
alter table public.match_lineups enable row level security;
alter table public.match_coaches enable row level security;

create policy "matches select for assigned groups" on public.matches for select to authenticated
	using (
		(select public.has_role((select auth.uid()), 'admin'))
		or age_group_id in (select public.my_group_ids())
		or age_group_id in (select public.my_child_group_ids())
	);
create policy "matches insert for admin or coach group" on public.matches for insert to authenticated
	with check (
		(select public.has_role((select auth.uid()), 'admin'))
		or age_group_id in (select public.my_group_ids())
	);
create policy "matches update for admin or coach group" on public.matches for update to authenticated
	using (
		(select public.has_role((select auth.uid()), 'admin'))
		or age_group_id in (select public.my_group_ids())
	)
	with check (
		(select public.has_role((select auth.uid()), 'admin'))
		or age_group_id in (select public.my_group_ids())
	);
create policy "matches delete for admin or coach group" on public.matches for delete to authenticated
	using (
		(select public.has_role((select auth.uid()), 'admin'))
		or age_group_id in (select public.my_group_ids())
	);

create policy "match lineups select by match access" on public.match_lineups for select to authenticated
	using (
		(select public.has_role((select auth.uid()), 'admin'))
		or exists (
			select 1 from public.matches m
			where m.id = match_lineups.match_id
				and m.age_group_id in (select public.my_group_ids())
		)
		or (
			match_lineups.player_id in (select public.my_player_ids())
			and exists (
				select 1 from public.matches m
				where m.id = match_lineups.match_id
					and m.age_group_id in (select public.my_child_group_ids())
			)
		)
	);
create policy "match lineups insert for admin or coach group" on public.match_lineups for insert to authenticated
	with check (
		exists (
			select 1 from public.matches m
			join public.players p on p.id = match_lineups.player_id
			where m.id = match_lineups.match_id
				and p.age_group_id = m.age_group_id
				and (
					(select public.has_role((select auth.uid()), 'admin'))
					or m.age_group_id in (select public.my_group_ids())
				)
		)
	);
create policy "match lineups update for admin or coach group" on public.match_lineups for update to authenticated
	using (
		exists (
			select 1 from public.matches m
			where m.id = match_lineups.match_id
				and (
					(select public.has_role((select auth.uid()), 'admin'))
					or m.age_group_id in (select public.my_group_ids())
				)
		)
	)
	with check (
		exists (
			select 1 from public.matches m
			join public.players p on p.id = match_lineups.player_id
			where m.id = match_lineups.match_id
				and p.age_group_id = m.age_group_id
				and (
					(select public.has_role((select auth.uid()), 'admin'))
					or m.age_group_id in (select public.my_group_ids())
				)
		)
	);
create policy "match lineups delete for admin or coach group" on public.match_lineups for delete to authenticated
	using (
		exists (
			select 1 from public.matches m
			where m.id = match_lineups.match_id
				and (
					(select public.has_role((select auth.uid()), 'admin'))
					or m.age_group_id in (select public.my_group_ids())
				)
		)
	);

create policy "match coaches select for assigned groups" on public.match_coaches for select to authenticated
	using (
		(select public.has_role((select auth.uid()), 'admin'))
		or exists (
			select 1 from public.matches m
			where m.id = match_coaches.match_id
				and m.age_group_id in (select public.my_group_ids())
		)
	);
create policy "match coaches insert for admin or coach group" on public.match_coaches for insert to authenticated
	with check (
		exists (
			select 1 from public.matches m
			where m.id = match_coaches.match_id
				and (
					(select public.has_role((select auth.uid()), 'admin'))
					or m.age_group_id in (select public.my_group_ids())
				)
				and match_coaches.coach_id in (select gc.coach_id from public.group_coaches(m.age_group_id) gc)
		)
	);
create policy "match coaches update for admin or coach group" on public.match_coaches for update to authenticated
	using (
		exists (
			select 1 from public.matches m
			where m.id = match_coaches.match_id
				and (
					(select public.has_role((select auth.uid()), 'admin'))
					or m.age_group_id in (select public.my_group_ids())
				)
		)
	)
	with check (
		exists (
			select 1 from public.matches m
			where m.id = match_coaches.match_id
				and (
					(select public.has_role((select auth.uid()), 'admin'))
					or m.age_group_id in (select public.my_group_ids())
				)
				and match_coaches.coach_id in (select gc.coach_id from public.group_coaches(m.age_group_id) gc)
		)
	);
create policy "match coaches delete for admin or coach group" on public.match_coaches for delete to authenticated
	using (
		exists (
			select 1 from public.matches m
			where m.id = match_coaches.match_id
				and (
					(select public.has_role((select auth.uid()), 'admin'))
					or m.age_group_id in (select public.my_group_ids())
				)
		)
	);

create or replace function public.public_matches()
returns table (
	id uuid,
	type text,
	competition text,
	opponent text,
	age_group_id uuid,
	age_group_name text,
	match_date date,
	kickoff_time time,
	venue text,
	home_away text,
	status text,
	our_score integer,
	opponent_score integer,
	note text
)
language sql stable security definer set search_path = '' as $$
	select m.id, m.type, m.competition, m.opponent, m.age_group_id, ag.name,
				 m.match_date, m.kickoff_time, m.venue, m.home_away, m.status,
				 m.our_score, m.opponent_score, m.note
	from public.matches m
	join public.age_groups ag on ag.id = m.age_group_id
	where m.published and m.status <> 'batal'
	order by m.match_date, m.kickoff_time;
$$;

create or replace function public.public_match(_id uuid)
returns table (
	id uuid,
	type text,
	competition text,
	opponent text,
	age_group_id uuid,
	age_group_name text,
	match_date date,
	kickoff_time time,
	venue text,
	home_away text,
	status text,
	our_score integer,
	opponent_score integer,
	note text,
	starting_lineup jsonb,
	substitutes jsonb,
	coaches jsonb
)
language sql stable security definer set search_path = '' as $$
	select m.id, m.type, m.competition, m.opponent, m.age_group_id, ag.name,
				 m.match_date, m.kickoff_time, m.venue, m.home_away, m.status,
				 m.our_score, m.opponent_score, m.note,
				 coalesce((
					 select jsonb_agg(jsonb_build_object(
						 'id', p.id,
						 'full_name', p.full_name,
						 'position', l.position,
						 'jersey_number', p.jersey_number,
						 'public_photo_path', p.public_photo_path,
						 'is_captain', l.is_captain,
						 'goals', l.goals,
						 'assists', l.assists
					 ) order by l.is_captain desc, p.jersey_number nulls last, p.full_name)
					 from public.match_lineups l
					 join public.players p on p.id = l.player_id and p.status = 'aktif'
					 where l.match_id = m.id and l.role = 'inti'
				 ), '[]'::jsonb),
				 coalesce((
					 select jsonb_agg(jsonb_build_object(
						 'id', p.id,
						 'full_name', p.full_name,
						 'position', l.position,
						 'jersey_number', p.jersey_number,
						 'public_photo_path', p.public_photo_path,
						 'is_captain', l.is_captain,
						 'goals', l.goals,
						 'assists', l.assists
					 ) order by p.jersey_number nulls last, p.full_name)
					 from public.match_lineups l
					 join public.players p on p.id = l.player_id and p.status = 'aktif'
					 where l.match_id = m.id and l.role = 'cadangan'
				 ), '[]'::jsonb),
				 coalesce((
					 select jsonb_agg(jsonb_build_object('full_name', p.full_name, 'role', mc.role)
						 order by case mc.role
							 when 'pelatih_kepala' then 1
							 when 'asisten' then 2
							 when 'pelatih_kiper' then 3
							 else 4
						 end, p.full_name)
					 from public.match_coaches mc
					 join public.profiles p on p.id = mc.coach_id
					 where mc.match_id = m.id
				 ), '[]'::jsonb)
	from public.matches m
	join public.age_groups ag on ag.id = m.age_group_id
	where m.id = _id and m.published and m.status <> 'batal';
$$;

create or replace function public.public_roster()
returns table (
	id uuid,
	full_name text,
	"position" text,
	jersey_number integer,
	age_group_id uuid,
	age_group_name text,
	public_photo_path text
)
language sql stable security definer set search_path = '' as $$
	select p.id, p.full_name, p.position, p.jersey_number,
				 p.age_group_id, ag.name, p.public_photo_path
	from public.players p
	join public.age_groups ag on ag.id = p.age_group_id
	where p.status = 'aktif'
	order by ag.sort_order, p.jersey_number nulls last, p.full_name;
$$;

create or replace function public.public_standings()
returns table (
	age_group_id uuid,
	age_group_name text,
	played integer,
	won integer,
	drawn integer,
	lost integer,
	goals_for integer,
	goals_against integer,
	points integer
)
language sql stable security definer set search_path = '' as $$
	select ag.id, ag.name,
				 count(m.id)::integer,
				 count(m.id) filter (where m.our_score > m.opponent_score)::integer,
				 count(m.id) filter (where m.our_score = m.opponent_score)::integer,
				 count(m.id) filter (where m.our_score < m.opponent_score)::integer,
				 coalesce(sum(m.our_score), 0)::integer,
				 coalesce(sum(m.opponent_score), 0)::integer,
				 (
					 count(m.id) filter (where m.our_score > m.opponent_score) * 3
					 + count(m.id) filter (where m.our_score = m.opponent_score)
				 )::integer
	from public.age_groups ag
	left join public.matches m on m.age_group_id = ag.id
		and m.type = 'resmi'
		and m.status = 'selesai'
		and m.published
		and m.our_score is not null
		and m.opponent_score is not null
	group by ag.id, ag.name, ag.sort_order
	order by ag.sort_order;
$$;

create or replace function public.public_player_stats()
returns table (
	id uuid,
	full_name text,
	"position" text,
	jersey_number integer,
	age_group_id uuid,
	age_group_name text,
	public_photo_path text,
	appearances integer,
	starts integer,
	goals integer,
	assists integer
)
language sql stable security definer set search_path = '' as $$
	select p.id, p.full_name, p.position, p.jersey_number,
				 p.age_group_id, ag.name, p.public_photo_path,
				 count(distinct m.id)::integer,
				 count(distinct m.id) filter (where l.role = 'inti')::integer,
				 coalesce(sum(l.goals) filter (where m.id is not null), 0)::integer,
				 coalesce(sum(l.assists) filter (where m.id is not null), 0)::integer
	from public.players p
	join public.age_groups ag on ag.id = p.age_group_id
	left join public.match_lineups l on l.player_id = p.id
	left join public.matches m on m.id = l.match_id
		and m.status = 'selesai'
		and m.published
	where p.status = 'aktif'
	group by p.id, p.full_name, p.position, p.jersey_number,
					 p.age_group_id, ag.name, ag.sort_order
	order by coalesce(sum(l.goals) filter (where m.id is not null), 0) desc,
					 coalesce(sum(l.assists) filter (where m.id is not null), 0) desc,
					 ag.sort_order, p.jersey_number nulls last, p.full_name;
$$;

revoke all on function public.public_matches() from public, anon, authenticated;
revoke all on function public.public_match(uuid) from public, anon, authenticated;
revoke all on function public.public_roster() from public, anon, authenticated;
revoke all on function public.public_standings() from public, anon, authenticated;
revoke all on function public.public_player_stats() from public, anon, authenticated;
grant execute on function public.public_matches() to anon, authenticated, service_role;
grant execute on function public.public_match(uuid) to anon, authenticated, service_role;
grant execute on function public.public_roster() to anon, authenticated, service_role;
grant execute on function public.public_standings() to anon, authenticated, service_role;
grant execute on function public.public_player_stats() to anon, authenticated, service_role;
