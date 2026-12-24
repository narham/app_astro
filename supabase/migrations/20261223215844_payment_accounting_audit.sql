alter table public.ppdb_applications
	add column registration_fee integer,
	add constraint ppdb_registration_fee_nonnegative
		check (registration_fee is null or registration_fee >= 0);

create table public.payment_status_events (
	id uuid primary key default gen_random_uuid(),
	entity_type text not null check (entity_type in ('fee_invoice', 'ppdb_application')),
	entity_id uuid not null,
	status_before text,
	status_after text not null,
	actor_id uuid references auth.users(id) on delete set null,
	created_at timestamptz not null default now()
);

create index payment_status_events_entity_idx
	on public.payment_status_events (entity_type, entity_id, created_at desc);

alter table public.payment_status_events enable row level security;
revoke all on public.payment_status_events from public, anon, authenticated;
grant select on public.payment_status_events to authenticated;
grant all on public.payment_status_events to service_role;

create policy "payment status events admin read"
	on public.payment_status_events for select to authenticated
	using ((select public.has_role((select auth.uid()), 'admin')));

create or replace function private.capture_payment_status_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
	_entity_type text;
	_status_before text;
	_status_after text;
begin
	_entity_type := case tg_table_name
		when 'fee_invoices' then 'fee_invoice'
		when 'ppdb_applications' then 'ppdb_application'
	end;

	if tg_table_name = 'fee_invoices' then
		_status_after := to_jsonb(new)->>'status';
		if tg_op = 'UPDATE' then
			_status_before := to_jsonb(old)->>'status';
		end if;
	else
		_status_after := to_jsonb(new)->>'payment_status';
		if tg_op = 'UPDATE' then
			_status_before := to_jsonb(old)->>'payment_status';
		end if;
	end if;

	if tg_op = 'UPDATE' and _status_before is not distinct from _status_after then
		return new;
	end if;

	insert into public.payment_status_events (
		entity_type, entity_id, status_before, status_after, actor_id
	) values (
		_entity_type, new.id, _status_before, _status_after, auth.uid()
	);

	return new;
end;
$$;

revoke all on function private.capture_payment_status_event() from public, anon, authenticated;

create trigger fee_invoice_payment_status_event
	after insert or update of status on public.fee_invoices
	for each row execute function private.capture_payment_status_event();

create trigger ppdb_payment_status_event
	after insert or update of payment_status on public.ppdb_applications
	for each row execute function private.capture_payment_status_event();

drop function public.ppdb_status(text, date);

create function public.ppdb_status(_code text, _birth_date date)
returns table (
	reg_code text,
	child_name text,
	status text,
	payment_status text,
	payment_method text,
	admin_note text,
	created_at timestamptz,
	registration_fee integer
)
language sql
stable
security definer
set search_path = ''
as $$
	select a.reg_code, a.child_name, a.status, a.payment_status, a.payment_method,
				 a.admin_note, a.created_at, a.registration_fee
	from public.ppdb_applications a
	where a.reg_code = upper(trim(_code)) and a.birth_date = _birth_date
$$;

grant execute on function public.ppdb_status(text, date) to anon, authenticated, service_role;
