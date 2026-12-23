insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
	('private-files', 'private-files', false, 5242880, array['image/*', 'application/pdf']),
	('public-media', 'public-media', false, 5242880, array['image/*'])
on conflict (id) do update set
	name = excluded.name,
	public = excluded.public,
	file_size_limit = excluded.file_size_limit,
	allowed_mime_types = excluded.allowed_mime_types;
