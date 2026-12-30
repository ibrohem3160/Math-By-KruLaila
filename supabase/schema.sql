-- ============================================================================
-- คณิตศาสตร์ Byครูลัยลา — Master PostgreSQL Schema & Row Level Security (Sprint 1)
-- Compatible with Supabase PostgreSQL 15+
-- วิธีใช้งาน: คัดลอกไฟล์นี้ทั้งหมดไปวางใน Supabase Dashboard -> SQL Editor -> Run
-- ============================================================================

create extension if not exists pgcrypto;

-- Private schema สำหรับฟังก์ชันช่วยตรวจสอบสิทธิ์ RLS (ไม่ถูกเปิดเผยผ่าน Data API)
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

-- ============================================================================
-- 1. CORE TABLES (ครบทั้ง 14 ตารางตาม SPEC.md)
-- ============================================================================

-- 1.1 ปีการศึกษาและภาคเรียน
create table if not exists public.academic_terms (
  id uuid primary key default gen_random_uuid(),
  year integer not null check (year between 2500 and 2700),
  semester smallint not null check (semester in (1, 2, 3)),
  is_active boolean not null default false,
  created_at timestamptz not null default now(),
  constraint academic_terms_year_semester_unique unique (year, semester)
);

-- บังคับให้มีภาคเรียนที่ active ได้ไม่เกิน 1 รายการพร้อมกัน
create unique index if not exists academic_terms_single_active_idx
  on public.academic_terms (is_active)
  where is_active = true;

-- 1.2 ห้องเรียน (ผูกกับปีการศึกษา/ภาคเรียน)
create table if not exists public.classrooms (
  id uuid primary key default gen_random_uuid(),
  term_id uuid not null references public.academic_terms(id) on delete cascade,
  grade_level smallint not null check (grade_level between 1 and 6),
  room_number text not null check (char_length(trim(room_number)) > 0),
  created_at timestamptz not null default now(),
  constraint classrooms_term_grade_room_unique unique (term_id, grade_level, room_number)
);

create index if not exists classrooms_term_id_idx
  on public.classrooms (term_id);
create index if not exists classrooms_term_grade_idx
  on public.classrooms (term_id, grade_level);

-- 1.3 นักเรียน (ล็อกอินด้วย รหัสนักเรียน + PIN แบบ bcrypt hash และ Single Active Session)
create table if not exists public.students (
  id uuid primary key default gen_random_uuid(),
  student_code text not null check (char_length(trim(student_code)) > 0),
  full_name text not null check (char_length(trim(full_name)) > 0),
  classroom_id uuid not null references public.classrooms(id) on delete cascade,
  pin_hash text not null,
  nickname text,
  avatar_url text,
  exp_points integer not null default 0 check (exp_points >= 0),
  active_session_token text,
  last_login_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint students_classroom_code_unique unique (classroom_id, student_code)
);

create index if not exists students_classroom_id_idx
  on public.students (classroom_id);
create index if not exists students_student_code_idx
  on public.students (student_code);
create index if not exists students_active_session_token_idx
  on public.students (active_session_token)
  where active_session_token is not null;

-- 1.4 รายวิชา (พื้นฐาน / เพิ่มเติม แยกตามระดับชั้น ม.1-ม.6)
create table if not exists public.subjects (
  id uuid primary key default gen_random_uuid(),
  grade_level smallint not null check (grade_level between 1 and 6),
  subject_type text not null check (subject_type in ('basic', 'additional')),
  code text not null check (char_length(trim(code)) > 0),
  name text not null check (char_length(trim(name)) > 0),
  created_at timestamptz not null default now(),
  constraint subjects_grade_code_unique unique (grade_level, code)
);

create index if not exists subjects_grade_type_idx
  on public.subjects (grade_level, subject_type);

-- 1.5 ตัวชี้วัด สพฐ. / ผลการเรียนรู้
create table if not exists public.obec_indicators (
  id uuid primary key default gen_random_uuid(),
  subject_id uuid not null references public.subjects(id) on delete cascade,
  indicator_code text not null check (char_length(trim(indicator_code)) > 0),
  description text not null default '',
  created_at timestamptz not null default now(),
  constraint obec_indicators_subject_code_unique unique (subject_id, indicator_code)
);

create index if not exists obec_indicators_subject_id_idx
  on public.obec_indicators (subject_id);

-- 1.6 บทเรียน (YouTube, Checkpoints, Desmos, Drive PDF, NotebookLM Audio, Gemini Gem)
create table if not exists public.lessons (
  id uuid primary key default gen_random_uuid(),
  subject_id uuid not null references public.subjects(id) on delete cascade,
  indicator_id uuid references public.obec_indicators(id) on delete set null,
  chapter_no integer not null check (chapter_no >= 1),
  title text not null check (char_length(trim(title)) > 0),
  youtube_url text,
  extra_videos_json jsonb not null default '[]'::jsonb,
  checkpoints_json jsonb not null default '[]'::jsonb,
  desmos_url text,
  drive_pdf_url text,
  notebooklm_audio_url text,
  gem_tutor_url text,
  is_published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists lessons_subject_id_idx
  on public.lessons (subject_id);
create index if not exists lessons_indicator_id_idx
  on public.lessons (indicator_id);
create index if not exists lessons_subject_chapter_idx
  on public.lessons (subject_id, chapter_no);

-- 1.7 ชุดข้อสอบ (Pre-test / Post-test)
create table if not exists public.exams (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  indicator_id uuid references public.obec_indicators(id) on delete set null,
  exam_type text not null check (exam_type in ('pre', 'post')),
  title text,
  time_limit_min integer not null default 30 check (time_limit_min > 0),
  max_attempts smallint not null default 1 check (max_attempts between 1 and 5),
  questions_count integer not null default 10 check (questions_count >= 0),
  created_at timestamptz not null default now()
);

create index if not exists exams_lesson_id_idx
  on public.exams (lesson_id);
create index if not exists exams_indicator_id_idx
  on public.exams (indicator_id);

-- 1.8 คลังข้อคำถาม (ปรนัย, เติมคำ, Step-by-step, อัปโหลดรูปวิธีทำ)
create table if not exists public.questions (
  id uuid primary key default gen_random_uuid(),
  exam_id uuid not null references public.exams(id) on delete cascade,
  q_type text not null check (q_type in ('mc', 'fill', 'step', 'photo')),
  prompt_latex text not null,
  param_template_json jsonb not null default '{}'::jsonb,
  choices_json jsonb not null default '[]'::jsonb,
  answer_key_json jsonb not null default '{}'::jsonb,
  graph_image_url text,
  points numeric(6,2) not null default 1.00 check (points >= 0),
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists questions_exam_id_idx
  on public.questions (exam_id);
create index if not exists questions_exam_order_idx
  on public.questions (exam_id, sort_order);

-- 1.9 รอบการเปิดห้องสอบรายห้อง (Realtime + รหัส 4 หลัก + สวิตช์เปิดเฉลย)
create table if not exists public.exam_sessions (
  id uuid primary key default gen_random_uuid(),
  exam_id uuid not null references public.exams(id) on delete cascade,
  classroom_id uuid not null references public.classrooms(id) on delete cascade,
  room_code_4digit text not null check (room_code_4digit ~ '^[0-9]{4}$'),
  is_open boolean not null default false,
  reveal_answers boolean not null default false,
  opened_at timestamptz,
  closed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists exam_sessions_exam_id_idx
  on public.exam_sessions (exam_id);
create index if not exists exam_sessions_classroom_id_idx
  on public.exam_sessions (classroom_id);
create index if not exists exam_sessions_classroom_open_idx
  on public.exam_sessions (classroom_id, is_open);

-- 1.10 ประวัติการเข้าสอบรายคน (รองรับสอบซ่อมสูงสุด 2 รอบ + Tab-Switch Detection)
create table if not exists public.exam_attempts (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.exam_sessions(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  attempt_no smallint not null default 1 check (attempt_no between 1 and 2),
  paper_code text,
  tab_switch_count integer not null default 0 check (tab_switch_count >= 0),
  tab_away_sec integer not null default 0 check (tab_away_sec >= 0),
  status text not null default 'in_progress' check (status in ('in_progress', 'submitted', 'graded')),
  total_score numeric(6,2) not null default 0.00 check (total_score >= 0),
  started_at timestamptz not null default now(),
  submitted_at timestamptz,
  constraint exam_attempts_unique_attempt unique (session_id, student_id, attempt_no)
);

create index if not exists exam_attempts_session_id_idx
  on public.exam_attempts (session_id);
create index if not exists exam_attempts_student_id_idx
  on public.exam_attempts (student_id);
create index if not exists exam_attempts_student_status_idx
  on public.exam_attempts (student_id, status);

-- 1.11 คำตอบรายข้อ (Auto-save + รูปถ่ายวิธีทำ + ร่างคะแนนจาก Gemini AI)
create table if not exists public.answers (
  id uuid primary key default gen_random_uuid(),
  attempt_id uuid not null references public.exam_attempts(id) on delete cascade,
  question_id uuid not null references public.questions(id) on delete cascade,
  rendered_params_json jsonb not null default '{}'::jsonb,
  student_response_json jsonb not null default '{}'::jsonb,
  photo_storage_path text,
  ai_draft_score numeric(6,2),
  ai_draft_feedback text,
  final_score numeric(6,2),
  is_graded boolean not null default false,
  updated_at timestamptz not null default now(),
  constraint answers_attempt_question_unique unique (attempt_id, question_id)
);

create index if not exists answers_attempt_id_idx
  on public.answers (attempt_id);
create index if not exists answers_question_id_idx
  on public.answers (question_id);

-- 1.12 ร้านค้าแลกสิทธิ์ (Gamification Rewards)
create table if not exists public.reward_items (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(trim(title)) > 0),
  description text not null default '',
  cost_points integer not null check (cost_points > 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists reward_items_active_idx
  on public.reward_items (is_active)
  where is_active = true;

-- 1.13 คำขอแลกสิทธิ์ของนักเรียน
create table if not exists public.reward_redemptions (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  item_id uuid not null references public.reward_items(id) on delete cascade,
  cost_points integer not null check (cost_points > 0),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  note text,
  requested_at timestamptz not null default now(),
  resolved_at timestamptz
);

create index if not exists reward_redemptions_student_id_idx
  on public.reward_redemptions (student_id);
create index if not exists reward_redemptions_item_id_idx
  on public.reward_redemptions (item_id);
create index if not exists reward_redemptions_status_idx
  on public.reward_redemptions (status);

-- 1.14 การตั้งค่าระบบ (Whitelist อีเมลครู, สวิตช์คลังทบทวนข้ามชั้น ฯลฯ)
create table if not exists public.system_settings (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  description text,
  updated_at timestamptz not null default now()
);

-- ค่าตั้งต้นของระบบ (ปรับแก้ admin_email เป็นอีเมล Google จริงของคุณครูลัยลา)
insert into public.system_settings (key, value, description)
values
  ('admin_email', '"krulaila@example.com"'::jsonb, 'อีเมล Google ของคุณครูผู้ดูแลระบบ (Whitelist)'),
  ('cross_grade_library_enabled', 'true'::jsonb, 'เปิด-ปิดแท็บคลังทบทวนข้ามระดับชั้น ม.1-ม.6'),
  ('default_student_pin', '"1234"'::jsonb, 'PIN เริ่มต้นสำหรับการนำเข้าและรีเซ็ตรหัสนักเรียน')
on conflict (key) do nothing;

-- ============================================================================
-- 2. UPDATED_AT TRIGGER HELPER
-- ============================================================================

create or replace function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_students_updated_at on public.students;
create trigger trg_students_updated_at
  before update on public.students
  for each row execute function private.set_updated_at();

drop trigger if exists trg_lessons_updated_at on public.lessons;
create trigger trg_lessons_updated_at
  before update on public.lessons
  for each row execute function private.set_updated_at();

drop trigger if exists trg_answers_updated_at on public.answers;
create trigger trg_answers_updated_at
  before update on public.answers
  for each row execute function private.set_updated_at();

drop trigger if exists trg_system_settings_updated_at on public.system_settings;
create trigger trg_system_settings_updated_at
  before update on public.system_settings
  for each row execute function private.set_updated_at();

-- ============================================================================
-- 3. RLS SECURITY HELPER FUNCTIONS (อยู่ใน private schema เพื่อความปลอดภัย)
-- ============================================================================

-- ตรวจสอบว่าผู้ใช้ที่ล็อกอินผ่าน Supabase Auth เป็นอีเมลคุณครูตาม Whitelist ใน system_settings
create or replace function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    (select auth.uid()) is not null
    and coalesce((select auth.jwt() ->> 'email'), '') <> ''
    and lower((select auth.jwt() ->> 'email')) = any (
      select lower(trim(e))
      from unnest(string_to_array(
        coalesce((select trim(both '"' from value::text) from public.system_settings where key = 'admin_email'), ''),
        ','
      )) as e
      where trim(e) <> ''
    );
$$;

-- อ่านรหัส student_id จาก session setting (ใช้เมื่อเชื่อมต่อในนามนักเรียนเฉพาะราย)
create or replace function private.current_student_id()
returns uuid
language sql
stable
set search_path = ''
as $$
  select nullif(current_setting('app.current_student_id', true), '')::uuid;
$$;

revoke execute on function private.is_admin() from public, anon;
grant execute on function private.is_admin() to authenticated;

revoke execute on function private.current_student_id() from public;
grant execute on function private.current_student_id() to authenticated, anon;

-- ============================================================================
-- 4. ENABLE ROW LEVEL SECURITY (ทุกตารางใน public)
-- ============================================================================

alter table public.academic_terms enable row level security;
alter table public.classrooms enable row level security;
alter table public.students enable row level security;
alter table public.subjects enable row level security;
alter table public.obec_indicators enable row level security;
alter table public.lessons enable row level security;
alter table public.exams enable row level security;
alter table public.questions enable row level security;
alter table public.exam_sessions enable row level security;
alter table public.exam_attempts enable row level security;
alter table public.answers enable row level security;
alter table public.reward_items enable row level security;
alter table public.reward_redemptions enable row level security;
alter table public.system_settings enable row level security;

-- ============================================================================
-- 5. RLS POLICIES
-- หลักการ:
--   1) คุณครูที่ผ่าน Google Sign-In Whitelist (private.is_admin()) จัดการได้ทุกตาราง
--   2) นักเรียนและบุคคลทั่วไปไม่สามารถอ่าน/แก้ไขข้อมูลของนักเรียนคนอื่น
--      (pin_hash, active_session_token, exam_attempts, answers, reward_redemptions)
--      ผ่าน Data API ได้โดยตรง (ฝั่ง Next.js Server ตรวจสอบ HTTP-only cookie +
--      active_session_token แล้วจึง query แบบจำกัดเฉพาะ student_id ของเจ้าตัว)
--   3) ตารางคลังข้อสอบ (questions) ถูกปิดการอ่านโดยตรงจาก anon เพื่อกันเฉลย (answer_key_json) รั่ว
-- ============================================================================

-- ----- academic_terms -----
drop policy if exists "admin_all_academic_terms" on public.academic_terms;
create policy "admin_all_academic_terms" on public.academic_terms
  for all to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

drop policy if exists "public_read_active_academic_terms" on public.academic_terms;
create policy "public_read_active_academic_terms" on public.academic_terms
  for select to anon, authenticated
  using (is_active = true);

-- ----- classrooms -----
drop policy if exists "admin_all_classrooms" on public.classrooms;
create policy "admin_all_classrooms" on public.classrooms
  for all to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

-- ----- students (เข้มงวดสูงสุด: ป้องกันนักเรียนดูข้อมูล/PIN/Session ของคนอื่น) -----
drop policy if exists "admin_all_students" on public.students;
create policy "admin_all_students" on public.students
  for all to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

drop policy if exists "student_read_own_profile" on public.students;
create policy "student_read_own_profile" on public.students
  for select to authenticated
  using (id = (select private.current_student_id()));

drop policy if exists "student_update_own_profile" on public.students;
create policy "student_update_own_profile" on public.students
  for update to authenticated
  using (id = (select private.current_student_id()))
  with check (id = (select private.current_student_id()));

-- ----- subjects -----
drop policy if exists "admin_all_subjects" on public.subjects;
create policy "admin_all_subjects" on public.subjects
  for all to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

drop policy if exists "public_read_subjects" on public.subjects;
create policy "public_read_subjects" on public.subjects
  for select to anon, authenticated
  using (true);

-- ----- obec_indicators -----
drop policy if exists "admin_all_obec_indicators" on public.obec_indicators;
create policy "admin_all_obec_indicators" on public.obec_indicators
  for all to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

drop policy if exists "public_read_obec_indicators" on public.obec_indicators;
create policy "public_read_obec_indicators" on public.obec_indicators
  for select to anon, authenticated
  using (true);

-- ----- lessons -----
drop policy if exists "admin_all_lessons" on public.lessons;
create policy "admin_all_lessons" on public.lessons
  for all to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

drop policy if exists "public_read_published_lessons" on public.lessons;
create policy "public_read_published_lessons" on public.lessons
  for select to anon, authenticated
  using (is_published = true);

-- ----- exams -----
drop policy if exists "admin_all_exams" on public.exams;
create policy "admin_all_exams" on public.exams
  for all to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

-- ----- questions (ห้ามเปิดให้ anon อ่านเด็ดขาดเพราะมี answer_key_json) -----
drop policy if exists "admin_all_questions" on public.questions;
create policy "admin_all_questions" on public.questions
  for all to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

-- ----- exam_sessions -----
drop policy if exists "admin_all_exam_sessions" on public.exam_sessions;
create policy "admin_all_exam_sessions" on public.exam_sessions
  for all to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

-- ----- exam_attempts (นักเรียนเข้าถึงได้เฉพาะของตนเองเท่านั้น) -----
drop policy if exists "admin_all_exam_attempts" on public.exam_attempts;
create policy "admin_all_exam_attempts" on public.exam_attempts
  for all to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

drop policy if exists "student_read_own_exam_attempts" on public.exam_attempts;
create policy "student_read_own_exam_attempts" on public.exam_attempts
  for select to authenticated
  using (student_id = (select private.current_student_id()));

drop policy if exists "student_insert_own_exam_attempts" on public.exam_attempts;
create policy "student_insert_own_exam_attempts" on public.exam_attempts
  for insert to authenticated
  with check (student_id = (select private.current_student_id()));

drop policy if exists "student_update_own_exam_attempts" on public.exam_attempts;
create policy "student_update_own_exam_attempts" on public.exam_attempts
  for update to authenticated
  using (student_id = (select private.current_student_id()))
  with check (student_id = (select private.current_student_id()));

-- ----- answers (นักเรียนเข้าถึงได้เฉพาะคำตอบภายใต้ exam_attempt ของตนเองเท่านั้น) -----
drop policy if exists "admin_all_answers" on public.answers;
create policy "admin_all_answers" on public.answers
  for all to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

drop policy if exists "student_read_own_answers" on public.answers;
create policy "student_read_own_answers" on public.answers
  for select to authenticated
  using (
    exists (
      select 1
      from public.exam_attempts ea
      where ea.id = answers.attempt_id
        and ea.student_id = (select private.current_student_id())
    )
  );

drop policy if exists "student_insert_own_answers" on public.answers;
create policy "student_insert_own_answers" on public.answers
  for insert to authenticated
  with check (
    exists (
      select 1
      from public.exam_attempts ea
      where ea.id = answers.attempt_id
        and ea.student_id = (select private.current_student_id())
    )
  );

drop policy if exists "student_update_own_answers" on public.answers;
create policy "student_update_own_answers" on public.answers
  for update to authenticated
  using (
    exists (
      select 1
      from public.exam_attempts ea
      where ea.id = answers.attempt_id
        and ea.student_id = (select private.current_student_id())
    )
  )
  with check (
    exists (
      select 1
      from public.exam_attempts ea
      where ea.id = answers.attempt_id
        and ea.student_id = (select private.current_student_id())
    )
  );

-- ----- reward_items -----
drop policy if exists "admin_all_reward_items" on public.reward_items;
create policy "admin_all_reward_items" on public.reward_items
  for all to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

drop policy if exists "public_read_active_reward_items" on public.reward_items;
create policy "public_read_active_reward_items" on public.reward_items
  for select to anon, authenticated
  using (is_active = true);

-- ----- reward_redemptions (นักเรียนเห็นและสร้างคำขอได้เฉพาะของตนเองเท่านั้น) -----
drop policy if exists "admin_all_reward_redemptions" on public.reward_redemptions;
create policy "admin_all_reward_redemptions" on public.reward_redemptions
  for all to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

drop policy if exists "student_read_own_reward_redemptions" on public.reward_redemptions;
create policy "student_read_own_reward_redemptions" on public.reward_redemptions
  for select to authenticated
  using (student_id = (select private.current_student_id()));

drop policy if exists "student_insert_own_reward_redemptions" on public.reward_redemptions;
create policy "student_insert_own_reward_redemptions" on public.reward_redemptions
  for insert to authenticated
  with check (student_id = (select private.current_student_id()));

-- ----- system_settings (เฉพาะคุณครูเท่านั้นที่อ่าน/แก้ไขได้) -----
drop policy if exists "admin_all_system_settings" on public.system_settings;
create policy "admin_all_system_settings" on public.system_settings
  for all to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));
