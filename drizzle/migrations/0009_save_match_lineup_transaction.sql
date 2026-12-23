create or replace function public.replace_match_lineup(
  _match_id uuid,
  _players jsonb,
  _coaches jsonb
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if _players is null or pg_catalog.jsonb_typeof(_players) <> 'array' then
    raise exception 'Players payload must be a JSON array' using errcode = '22023';
  end if;
  if _coaches is null or pg_catalog.jsonb_typeof(_coaches) <> 'array' then
    raise exception 'Coaches payload must be a JSON array' using errcode = '22023';
  end if;

  delete from public.match_lineups as existing
  where existing.match_id = _match_id
    and not exists (
      select 1
      from pg_catalog.jsonb_to_recordset(_players) as selected(player_id uuid)
      where selected.player_id = existing.player_id
    );

  insert into public.match_lineups (
    match_id,
    player_id,
    role,
    position,
    is_captain,
    goals,
    assists
  )
  select
    _match_id,
    selected.player_id,
    selected.role,
    coalesce(selected.position, ''),
    coalesce(selected.is_captain, false),
    coalesce(selected.goals, 0),
    coalesce(selected.assists, 0)
  from pg_catalog.jsonb_to_recordset(_players) as selected(
    player_id uuid,
    role text,
    position text,
    is_captain boolean,
    goals integer,
    assists integer
  )
  on conflict (match_id, player_id) do update set
    role = excluded.role,
    position = excluded.position,
    is_captain = excluded.is_captain,
    goals = excluded.goals,
    assists = excluded.assists;

  delete from public.match_coaches as existing
  where existing.match_id = _match_id
    and not exists (
      select 1
      from pg_catalog.jsonb_to_recordset(_coaches) as selected(coach_id uuid)
      where selected.coach_id = existing.coach_id
    );

  insert into public.match_coaches (match_id, coach_id, role)
  select _match_id, selected.coach_id, selected.role
  from pg_catalog.jsonb_to_recordset(_coaches) as selected(coach_id uuid, role text)
  on conflict (match_id, coach_id) do update set role = excluded.role;
end;
$$;

revoke all on function public.replace_match_lineup(uuid, jsonb, jsonb) from public, anon;
grant execute on function public.replace_match_lineup(uuid, jsonb, jsonb) to authenticated, service_role;