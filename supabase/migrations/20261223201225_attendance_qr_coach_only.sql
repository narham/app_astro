alter table public.attendance
	add column recorded_at timestamptz,
	add column recorded_by uuid references public.profiles(id) on delete set null;

create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create or replace function private.can_scan_attendance(_session_id uuid, _player_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
	select (select auth.uid()) is not null
		and (select public.has_role((select auth.uid()), 'pelatih'))
		and exists (
			select 1
			from public.training_sessions s
			join public.players p on p.id = _player_id
			where s.id = _session_id
				and p.status = 'aktif'
				and p.age_group_id = s.age_group_id
				and (s.training_group_id is null or p.training_group_id = s.training_group_id)
				and (
					s.age_group_id in (select public.my_group_ids())
					or s.training_group_id in (select public.my_training_group_ids())
				)
		);
$$;
revoke all on function private.can_scan_attendance(uuid, uuid) from public, anon;
grant execute on function private.can_scan_attendance(uuid, uuid) to authenticated;

create or replace function private.set_attendance_scan_metadata()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
	new.recorded_at := statement_timestamp();
	new.recorded_by := (select auth.uid());
	return new;
end;
$$;
revoke all on function private.set_attendance_scan_metadata() from public, anon, authenticated;

create trigger attendance_set_scan_metadata
before insert on public.attendance
for each row execute function private.set_attendance_scan_metadata();

drop policy if exists "attendance insert" on public.attendance;
drop policy if exists "attendance update" on public.attendance;
drop policy if exists "attendance delete" on public.attendance;

revoke all on table public.attendance from anon, authenticated;
grant select, insert on table public.attendance to authenticated;

create policy "attendance insert by assigned coach"
	on public.attendance for insert to authenticated
	with check (
		status = 'hadir'
		and note = ''
		and recorded_by = (select auth.uid())
		and recorded_at is not null
		and (select private.can_scan_attendance(session_id, player_id))
	);
