-- ============================================================================
-- คณิตศาสตร์ Byครูลัยลา — Supabase Storage Setup (Sprint 4)
-- สร้าง Private Bucket "student-work" สำหรับเก็บรูปสมุดแสดงวิธีทำ (≤ 150 KB/รูป)
-- โครงสร้างโฟลเดอร์: term_id/classroom_id/exam_id/<filename>.jpg
-- วิธีใช้งาน: รันใน Supabase Dashboard -> SQL Editor
-- ============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'student-work',
  'student-work',
  false,
  524288, -- จำกัดสูงสุด 512 KB (ฝั่งเบราว์เซอร์บีบอัดให้ ≤ 150 KB อยู่แล้ว)
  array['image/jpeg', 'image/webp', 'image/png']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Policy สำหรับคุณครูผู้ดูแลระบบ (Admin Whitelist)
-- การอัปโหลดฝั่งนักเรียนและการดึงรูปตรวจจะดำเนินการผ่าน Next.js Server API (Service Role)
-- เพื่อความปลอดภัยสูงสุดและป้องกันนักเรียนเปิดดูรูปคำตอบของเพื่อน
drop policy if exists "admin_read_student_work" on storage.objects;
create policy "admin_read_student_work" on storage.objects
  for select to authenticated
  using (bucket_id = 'student-work' and (select private.is_admin()));

drop policy if exists "admin_delete_student_work" on storage.objects;
create policy "admin_delete_student_work" on storage.objects
  for delete to authenticated
  using (bucket_id = 'student-work' and (select private.is_admin()));
