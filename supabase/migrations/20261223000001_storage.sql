-- Proctify storage: private faculty-files bucket + per-faculty folder policies.
-- Safe to apply once via `supabase db push` (bucket insert is conflict-safe,
-- policies are duplicate-guarded). Files live under <faculty_id>/... ;
-- faculty can only touch their own folder. Webcam snapshots are written by
-- the student-submit Edge Function with the service role (bypasses RLS).

insert into storage.buckets (id, name, public)
values ('faculty-files', 'faculty-files', false)
on conflict (id) do nothing;

do $$
begin
  create policy "faculty read own files" on storage.objects
    for select to authenticated
    using (bucket_id = 'faculty-files'
      and (storage.foldername(name))[1] = auth.uid()::text);
exception when duplicate_object then null;
end $$;

do $$
begin
  create policy "faculty upload own files" on storage.objects
    for insert to authenticated
    with check (bucket_id = 'faculty-files'
      and (storage.foldername(name))[1] = auth.uid()::text);
exception when duplicate_object then null;
end $$;

do $$
begin
  create policy "faculty delete own files" on storage.objects
    for delete to authenticated
    using (bucket_id = 'faculty-files'
      and (storage.foldername(name))[1] = auth.uid()::text);
exception when duplicate_object then null;
end $$;
