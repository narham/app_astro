alter table public.site_settings
	add constraint site_settings_fees_nonnegative
		check (registration_fee >= 0 and monthly_fee >= 0);

create function private.snapshot_ppdb_registration_fee()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
	select settings.registration_fee
		into new.registration_fee
		from public.site_settings settings
		where settings.id = true;

	if new.registration_fee is null then
		raise exception 'Biaya pendaftaran belum dikonfigurasi'
			using errcode = '23502';
	end if;

	return new;
end;
$$;

revoke all on function private.snapshot_ppdb_registration_fee() from public, anon, authenticated;

create trigger ppdb_registration_fee_snapshot
	before insert on public.ppdb_applications
	for each row execute function private.snapshot_ppdb_registration_fee();

drop policy "ppdb public insert" on public.ppdb_applications;

create policy "ppdb public insert" on public.ppdb_applications
	for insert to anon, authenticated
	with check (
		status = 'baru'
		and payment_status in ('belum', 'menunggu_verifikasi')
		and player_id is null
		and admin_note = ''
		and registration_fee = (
			select settings.registration_fee
			from public.site_settings settings
			where settings.id = true
		)
	);
