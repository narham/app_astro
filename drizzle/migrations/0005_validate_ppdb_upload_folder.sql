drop policy "private-files ppdb upload anon" on storage.objects;

create policy "private-files ppdb upload anon" on storage.objects for insert to anon
  with check (
    bucket_id = 'private-files'
    and (storage.foldername(name))[1] = 'ppdb'
    and (storage.foldername(name))[2] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    and array_length(storage.foldername(name), 1) = 2
  );