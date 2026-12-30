-- ============================================================================
-- คณิตศาสตร์ Byครูลัยลา — Migration: 3-Level Difficulty & Adaptive Content
-- รันไฟล์นี้ใน Supabase Dashboard -> SQL Editor (ออกแบบให้รันซ้ำได้ปลอดภัย)
-- ============================================================================

-- 1. เพิ่มคอลัมน์ content_by_level_json ในตาราง lessons
-- โครงสร้าง:
-- {
--   "level_1": { "title": "...", "summary_latex": "...", "examples": [{ "prompt_latex": "...", "solution_latex": "..." }] },
--   "level_2": { ... },
--   "level_3": { ... }
-- }
alter table public.lessons
  add column if not exists content_by_level_json jsonb not null default '{}'::jsonb;

-- 2. เพิ่มคอลัมน์ difficulty_level ในตาราง questions (1=ปูพื้นฐาน, 2=มาตรฐาน สสวท., 3=ท้าทาย/ติวสอบ)
alter table public.questions
  add column if not exists difficulty_level smallint not null default 2;

do $$
begin
  if not exists (
    select 1
      from pg_constraint
     where conname = 'questions_difficulty_level_check'
       and conrelid = 'public.questions'::regclass
  ) then
    alter table public.questions
      add constraint questions_difficulty_level_check
      check (difficulty_level in (1, 2, 3));
  end if;
end $$;

create index if not exists questions_exam_difficulty_idx
  on public.questions (exam_id, difficulty_level, sort_order);

-- 3. เพิ่มคอลัมน์ level_mix_json ในตาราง exams (กำหนดสัดส่วนการสุ่มข้อสอบตามเลเวล)
-- ตัวอย่าง: {"level_1": 3, "level_2": 5, "level_3": 2} (หากเป็น null หรือผลรวมเป็น 0 จะใช้ทุกข้อ)
alter table public.exams
  add column if not exists level_mix_json jsonb;
