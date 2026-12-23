drop policy if exists "sessions insert" on public.training_sessions;
create policy "sessions insert" on public.training_sessions for insert to authenticated with check (
  (select public.has_role((select auth.uid()), 'admin'))
  or (
    (select public.has_role((select auth.uid()), 'pelatih'))
    and age_group_id in (select public.my_group_ids())
  )
);

drop policy if exists "sessions update" on public.training_sessions;
create policy "sessions update" on public.training_sessions for update to authenticated
  using (
    (select public.has_role((select auth.uid()), 'admin'))
    or (
      (select public.has_role((select auth.uid()), 'pelatih'))
      and age_group_id in (select public.my_group_ids())
    )
  )
  with check (
    (select public.has_role((select auth.uid()), 'admin'))
    or (
      (select public.has_role((select auth.uid()), 'pelatih'))
      and age_group_id in (select public.my_group_ids())
    )
  );

drop policy if exists "sessions delete" on public.training_sessions;
create policy "sessions delete" on public.training_sessions for delete to authenticated using (
  (select public.has_role((select auth.uid()), 'admin'))
  or (
    (select public.has_role((select auth.uid()), 'pelatih'))
    and age_group_id in (select public.my_group_ids())
  )
);