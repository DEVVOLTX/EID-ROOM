-- =====================================================================
--  غرفة العيد · موسيقى الغرفة على Supabase Storage
--  الصق البلوك ده كله في: Supabase → SQL Editor → New query → Run
--  آمن يتنفّذ أكتر من مرة.
-- =====================================================================

-- 1) الباكِت: قراءة عامة، حد 3 ميجا للملف، أنواع صوت بس
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('eid-music', 'eid-music', true, 3145728,
        array['audio/mpeg','audio/mp4','audio/aac','audio/ogg','audio/wav','audio/x-wav','audio/webm','audio/x-m4a','audio/m4a'])
on conflict (id) do update
   set public             = true,
       file_size_limit    = excluded.file_size_limit,
       allowed_mime_types = excluded.allowed_mime_types;

-- 2) الصلاحيات: أي حد يقرا، والرفع بس جوه فولدر غرفة موجودة
drop policy if exists "eid music read"    on storage.objects;
drop policy if exists "eid music write"   on storage.objects;
drop policy if exists "eid music replace" on storage.objects;

create policy "eid music read" on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'eid-music');

create policy "eid music write" on storage.objects
  for insert to anon, authenticated
  with check (
    bucket_id = 'eid-music'
    and exists (
      select 1 from public.eid_rooms r
       where r.code = upper(split_part(storage.objects.name, '/', 1))
    )
  );

create policy "eid music replace" on storage.objects
  for update to anon, authenticated
  using (bucket_id = 'eid-music')
  with check (
    bucket_id = 'eid-music'
    and exists (
      select 1 from public.eid_rooms r
       where r.code = upper(split_part(storage.objects.name, '/', 1))
    )
  );

notify pgrst, 'reload schema';
