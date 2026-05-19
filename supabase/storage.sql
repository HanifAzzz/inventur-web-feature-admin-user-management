-- Optional storage setup for product images.
-- Run this only after the main schema succeeds.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'product-images',
  'product-images',
  true,
  5242880,
  array['image/png', 'image/jpeg', 'image/webp', 'image/gif']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Anyone can read product images" on storage.objects;
drop policy if exists "Authenticated users can upload product images" on storage.objects;

create policy "Anyone can read product images" on storage.objects
  for select using (bucket_id = 'product-images');

create policy "Authenticated users can upload product images" on storage.objects
  for insert with check (bucket_id = 'product-images' and auth.role() = 'authenticated');
