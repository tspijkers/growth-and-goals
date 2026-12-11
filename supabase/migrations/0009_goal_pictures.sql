-- Goal pictures (Pro). Files live in a private Storage bucket, one folder per
-- user: goal-pictures/<user id>/<goal id>-<time>.jpg. goals.image_path already
-- exists, and enforce_free_limits already stops free accounts from setting it.
-- Run this once in the Supabase SQL editor.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('goal-pictures', 'goal-pictures', false, 3145728, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

-- Everyone can see and remove their own pictures (so nothing is stranded if
-- they ever lose access); only Pro accounts can add or replace them.
create policy "goal pictures: read own" on storage.objects
  for select to authenticated
  using (bucket_id = 'goal-pictures' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "goal pictures: pro upload" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'goal-pictures'
    and (storage.foldername(name))[1] = auth.uid()::text
    and exists (select 1 from public.profiles where id = auth.uid() and is_pro)
  );

create policy "goal pictures: pro replace" on storage.objects
  for update to authenticated
  using (bucket_id = 'goal-pictures' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (
    bucket_id = 'goal-pictures'
    and (storage.foldername(name))[1] = auth.uid()::text
    and exists (select 1 from public.profiles where id = auth.uid() and is_pro)
  );

create policy "goal pictures: delete own" on storage.objects
  for delete to authenticated
  using (bucket_id = 'goal-pictures' and (storage.foldername(name))[1] = auth.uid()::text);
