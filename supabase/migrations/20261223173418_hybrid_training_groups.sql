create table public.training_groups (
	id uuid primary key default gen_random_uuid(),
	age_group_id uuid not null references public.age_groups(id) on delete cascade,
	name text not null,
	description text not null default '',
	created_at timestamptz not null default now(),
	unique (id, age_group_id),
	unique (age_group_id, name)
);

create index training_groups_age_group_idx on public.training_groups (age_group_id, name);

create table public.coach_training_groups (
	coach_id uuid not null references public.profiles(id) on delete cascade,
	training_group_id uuid not null references public.training_groups(id) on delete cascade,
	created_at timestamptz not null default now(),
	primary key (coach_id, training_group_id)
);

create index coach_training_groups_group_coach_idx
	on public.coach_training_groups (training_group_id, coach_id);

alter table public.players add column training_group_id uuid;
alter table public.players
	add constraint players_training_group_age_group_fkey
	foreign key (training_group_id, age_group_id)
	references public.training_groups (id, age_group_id)
	on delete set null (training_group_id);

alter table public.training_sessions add column training_group_id uuid;
alter table public.training_sessions
	add constraint training_sessions_training_group_age_group_fkey
	foreign key (training_group_id, age_group_id)
	references public.training_groups (id, age_group_id)
	on delete set null (training_group_id);

create index training_sessions_training_group_date_idx
	on public.training_sessions (training_group_id, session_date desc);

revoke all on public.training_groups, public.coach_training_groups from anon, authenticated;
grant select, insert, update, delete on public.training_groups, public.coach_training_groups to authenticated;
grant all on public.training_groups, public.coach_training_groups to service_role;

alter table public.training_groups enable row level security;
alter table public.coach_training_groups enable row level security;

create or replace function public.my_training_group_ids()
returns setof uuid
language sql stable security definer set search_path = public as $$
	select training_group_id
	from public.coach_training_groups
	where coach_id = (select auth.uid())
$$;
revoke execute on function public.my_training_group_ids() from public, anon;
grant execute on function public.my_training_group_ids() to authenticated, service_role;

create or replace function public.coach_player_ids()
returns setof uuid
language sql stable security definer set search_path = public as $$
	select p.id
	from public.players p
	where p.age_group_id in (select public.my_group_ids())
		or p.training_group_id in (select public.my_training_group_ids())
$$;

create or replace function public.my_match_age_group_ids()
returns setof uuid
language sql stable security definer set search_path = public as $$
	select age_group_id
	from public.coach_groups
	where coach_id = (select auth.uid())
	union
	select tg.age_group_id
	from public.training_groups tg
	join public.coach_training_groups ctg on ctg.training_group_id = tg.id
	where ctg.coach_id = (select auth.uid())
$$;
revoke execute on function public.my_match_age_group_ids() from public, anon;
grant execute on function public.my_match_age_group_ids() to authenticated, service_role;

create or replace function public.group_coaches(_age_group_id uuid)
returns table (coach_id uuid, full_name text)
language sql stable security definer set search_path = '' as $$
	select distinct p.id, p.full_name
	from public.profiles p
	join public.user_roles ur on ur.user_id = p.id and ur.role = 'pelatih'
	where p.status = 'active'
		and p.id in (
			select cg.coach_id
			from public.coach_groups cg
			where cg.age_group_id = _age_group_id
			union
			select ctg.coach_id
			from public.coach_training_groups ctg
			join public.training_groups tg on tg.id = ctg.training_group_id
			where tg.age_group_id = _age_group_id
		)
		and (
			(select public.has_role((select auth.uid()), 'admin'))
			or _age_group_id in (select public.my_group_ids())
			or exists (
				select 1
				from public.training_groups tg
				where tg.age_group_id = _age_group_id
					and tg.id in (select public.my_training_group_ids())
			)
		)
	order by p.full_name;
$$;

create policy "training groups select" on public.training_groups for select to authenticated using (
	(select public.has_role((select auth.uid()), 'admin'))
	or age_group_id in (select public.my_group_ids())
	or id in (select public.my_training_group_ids())
	or age_group_id in (select public.my_child_group_ids())
);
create policy "training groups admin insert" on public.training_groups for insert to authenticated
	with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "training groups admin update" on public.training_groups for update to authenticated
	using ((select public.has_role((select auth.uid()), 'admin')))
	with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "training groups admin delete" on public.training_groups for delete to authenticated
	using ((select public.has_role((select auth.uid()), 'admin')));

create policy "coach training groups select" on public.coach_training_groups for select to authenticated using (
	coach_id = (select auth.uid())
	or (select public.has_role((select auth.uid()), 'admin'))
);
create policy "coach training groups admin insert" on public.coach_training_groups for insert to authenticated
	with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "coach training groups admin delete" on public.coach_training_groups for delete to authenticated
	using ((select public.has_role((select auth.uid()), 'admin')));

drop policy if exists "players select" on public.players;
create policy "players select" on public.players for select to authenticated using (
	(select public.has_role((select auth.uid()), 'admin'))
	or age_group_id in (select public.my_group_ids())
	or training_group_id in (select public.my_training_group_ids())
	or id in (select public.my_player_ids())
);

drop policy if exists "sessions select" on public.training_sessions;
create policy "sessions select" on public.training_sessions for select to authenticated using (
	(select public.has_role((select auth.uid()), 'admin'))
	or age_group_id in (select public.my_group_ids())
	or training_group_id in (select public.my_training_group_ids())
	or age_group_id in (select public.my_child_group_ids())
);

drop policy if exists "sessions insert" on public.training_sessions;
create policy "sessions insert" on public.training_sessions for insert to authenticated with check (
	(select public.has_role((select auth.uid()), 'admin'))
	or training_group_id in (select public.my_training_group_ids())
	or age_group_id in (select public.my_group_ids())
);

drop policy if exists "sessions update" on public.training_sessions;
create policy "sessions update" on public.training_sessions for update to authenticated
	using (
		(select public.has_role((select auth.uid()), 'admin'))
		or training_group_id in (select public.my_training_group_ids())
		or age_group_id in (select public.my_group_ids())
	)
	with check (
		(select public.has_role((select auth.uid()), 'admin'))
		or training_group_id in (select public.my_training_group_ids())
		or age_group_id in (select public.my_group_ids())
	);

drop policy if exists "sessions delete" on public.training_sessions;
create policy "sessions delete" on public.training_sessions for delete to authenticated using (
	(select public.has_role((select auth.uid()), 'admin'))
	or training_group_id in (select public.my_training_group_ids())
	or age_group_id in (select public.my_group_ids())
);

create policy "matches select for training group coaches" on public.matches for select to authenticated
	using (age_group_id in (select public.my_match_age_group_ids()));
create policy "matches insert for training group coaches" on public.matches for insert to authenticated
	with check (age_group_id in (select public.my_match_age_group_ids()));
create policy "matches update for training group coaches" on public.matches for update to authenticated
	using (age_group_id in (select public.my_match_age_group_ids()))
	with check (age_group_id in (select public.my_match_age_group_ids()));
create policy "matches delete for training group coaches" on public.matches for delete to authenticated
	using (age_group_id in (select public.my_match_age_group_ids()));

create policy "match lineups select for training group coaches" on public.match_lineups for select to authenticated
	using (
		exists (
			select 1 from public.matches m
			where m.id = match_lineups.match_id
				and m.age_group_id in (select public.my_match_age_group_ids())
		)
	);
create policy "match lineups insert for training group coaches" on public.match_lineups for insert to authenticated
	with check (
		exists (
			select 1 from public.matches m
			join public.players p on p.id = match_lineups.player_id
			where m.id = match_lineups.match_id
				and p.age_group_id = m.age_group_id
				and m.age_group_id in (select public.my_match_age_group_ids())
		)
	);
create policy "match lineups update for training group coaches" on public.match_lineups for update to authenticated
	using (
		exists (
			select 1 from public.matches m
			where m.id = match_lineups.match_id
				and m.age_group_id in (select public.my_match_age_group_ids())
		)
	)
	with check (
		exists (
			select 1 from public.matches m
			join public.players p on p.id = match_lineups.player_id
			where m.id = match_lineups.match_id
				and p.age_group_id = m.age_group_id
				and m.age_group_id in (select public.my_match_age_group_ids())
		)
	);
create policy "match lineups delete for training group coaches" on public.match_lineups for delete to authenticated
	using (
		exists (
			select 1 from public.matches m
			where m.id = match_lineups.match_id
				and m.age_group_id in (select public.my_match_age_group_ids())
		)
	);

create policy "match coaches select for training group coaches" on public.match_coaches for select to authenticated
	using (
		exists (
			select 1 from public.matches m
			where m.id = match_coaches.match_id
				and m.age_group_id in (select public.my_match_age_group_ids())
		)
	);
create policy "match coaches insert for training group coaches" on public.match_coaches for insert to authenticated
	with check (
		exists (
			select 1 from public.matches m
			where m.id = match_coaches.match_id
				and m.age_group_id in (select public.my_match_age_group_ids())
				and match_coaches.coach_id in (select gc.coach_id from public.group_coaches(m.age_group_id) gc)
		)
	);
create policy "match coaches update for training group coaches" on public.match_coaches for update to authenticated
	using (
		exists (
			select 1 from public.matches m
			where m.id = match_coaches.match_id
				and m.age_group_id in (select public.my_match_age_group_ids())
		)
	)
	with check (
		exists (
			select 1 from public.matches m
			where m.id = match_coaches.match_id
				and m.age_group_id in (select public.my_match_age_group_ids())
				and match_coaches.coach_id in (select gc.coach_id from public.group_coaches(m.age_group_id) gc)
		)
	);
create policy "match coaches delete for training group coaches" on public.match_coaches for delete to authenticated
	using (
		exists (
			select 1 from public.matches m
			where m.id = match_coaches.match_id
				and m.age_group_id in (select public.my_match_age_group_ids())
		)
	);
