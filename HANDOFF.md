# Handoff Document — เว็บไซต์ "คณิตศาสตร์ Byครูลัยลา"

> เอกสารส่งมอบงานสำหรับคุณครูลัยลา, ผู้พัฒนาต่อ และ AI Coding Agent ที่มารับช่วงต่อโปรเจกต์
> อัปเดตล่าสุด: 30 ธันวาคม 2569 (หลังเสร็จสิ้น Sprint 0–6 และตั้งค่า Supabase / Vercel / GitHub `SITE_URL` แล้ว)

---

## 1. สถานะโปรเจกต์ปัจจุบัน (Project Snapshot)

- **Repository:** `https://github.com/ibrohem3160/Math-By-KruLaila.git`
- **Branch หลัก:** `main`
- **สถานะโค้ด:** พัฒนาครบทั้ง **Sprint 0 – Sprint 6** แล้ว (`npm run lint` และ `npm run build` ผ่าน 100%, 52 routes, working tree สะอาด)
- **สถานะ Cloud:** สร้างโปรเจกต์ **Supabase** (รัน SQL/Realtime/Storage ครบแล้ว), สร้างโปรเจกต์ **Vercel** (ตั้งค่า Env 4 ตัวแล้ว รอเชื่อมต่อ GitHub & Deploy ครั้งแรก), และตั้งตัวแปร **`SITE_URL`** ใน GitHub Actions แล้ว
- **เอกสารอ้างอิงคู่กัน:**
  - สเปกแม่บท: [SPEC.md](./SPEC.md)
  - คู่มือติดตั้งและ Deploy ฉบับเต็ม: [README.md](./README.md)
  - ตัวอย่างตัวแปรสภาพแวดล้อม: [.env.example](./.env.example)

### ประวัติ Commit ล่าสุดบน GitHub (`origin/main`)

```text
0a317ed chore(db): support comma-separated emails in private.is_admin()
099a684 docs: add HANDOFF.md summary of completed sprints and next steps
4d0593b chore(sprint-6): polish mobile UX, audit security/RLS, and add deployment README
3094662 feat(sprint-5): add PaPhor.5/VPA Excel export, student profile, leaderboard, and rewards store
c985530 feat(sprint-4): add compressed photo upload, Gemini AI draft grading, and storage cleanup
d2cfc5a feat(sprint-3): build anti-cheat exam engine, dynamic math params, and Realtime controls
42f9b60 feat(sprint-2): add OBEC curriculum admin, M2/M6 Term 2 seed, and Hybrid lesson UI
e97c40e feat(sprint-1): add PostgreSQL schema, RLS, dual auth, Excel roster import, and PIN reset
d61c3a0 feat(sprint-0): initialize Next.js, Dark/Light theme, KaTeX, Supabase, and keep-alive cron
```

---

## 2. สรุปสิ่งที่ทำเสร็จแล้ว (Completed Work)

### โครงสร้างพื้นฐาน & สถาปัตยกรรม (Zero-Card Stack)
- **Frontend / API:** Next.js `16.5.3` (App Router, Turbopack, TypeScript), React `19.3.1`, Tailwind CSS v4, `lucide-react`, `katex`, `xlsx` (SheetJS), `bcryptjs`
- **ธีม & ภาษาไทย:** Clean Modern รองรับ **Dark Mode / Light Mode Toggle** (กันหน้าจอกะพริบด้วย init script), ฟอนต์ `Prompt` และ `Sarabun` (`subsets: ["thai", "latin"]`), ปรับ Responsive สำหรับมือถือ 360px / iPad / คอมพิวเตอร์โรงเรียน
- **Supabase Integration:** `@supabase/supabase-js` และ `@supabase/ssr` (แยก Browser client, Server client, Service Role client และ Next.js 16 `src/proxy.ts`)
- **Keep-Alive Cron:** `/api/health` (Dynamic `connection()`, `no-store`) + `.github/workflows/keep-alive.yml` (cron `0 3 */3 * *` ทุก 3 วัน)

### ฟีเจอร์แยกตาม Sprint

- **Sprint 0 — Setup & Foundation**
  - `MathRenderer` (`src/components/MathRenderer.tsx`) เรนเดอร์สมการ KaTeX ทั้ง inline (`$...$`) และ display (`$$...$$`) พร้อมหน้าทดสอบและ Playground สด (`/math-test`)
- **Sprint 1 — Database Schema & Dual Auth**
  - [supabase/schema.sql](./supabase/schema.sql) ครบ 14 ตาราง + Foreign Keys + Indexes + RLS (`private.is_admin()`, `private.current_student_id()`)
  - ครู (Admin): `/admin/login` — Google Sign-In ผ่าน Supabase Auth + Whitelist `NEXT_PUBLIC_ADMIN_EMAIL`
  - นักเรียน: `/login` — `รหัสนักเรียน + PIN` (bcrypt hash) + Single Active Session (`active_session_token` + HTTP-only cookie `krulaila_student_session`)
  - จัดการนักเรียน: `/admin/students` — ปีการศึกษา/ภาคเรียน, ห้องเรียน, นำเข้ารายชื่อจาก Excel (`.xlsx`), รีเซ็ต PIN รายคน/ทั้งห้อง
- **Sprint 2 — Curriculum, OBEC Indicators & Hybrid Learning UI**
  - [supabase/seed_m2_m6_term2.sql](./supabase/seed_m2_m6_term2.sql) — ม.2 พื้นฐาน (`ค22102` 5 บท) + เพิ่มเติม (`ค22202` 3 บท), ม.6 พื้นฐาน (`ค33102` 3 บท) + เพิ่มเติม (`ค33202` 4 บท)
  - `/admin/curriculum` — จัดการรายวิชา ม.1–ม.6, ตัวชี้วัด สพฐ., บทเรียน, YouTube + คลิปเสริม, Interactive Checkpoints (Visual + JSON), Desmos/GeoGebra, Drive PDF, NotebookLM Audio, Gemini Gem และสวิตช์เปิด–ปิดคลังทบทวนข้ามชั้น
  - `/dashboard` (เฉพาะชั้นตัวเอง), `/library` (ข้ามชั้น ม.1–ม.6 ไม่นับ ปพ.5), `/lessons/[id]` (YouTube IFrame Player API หยุดอัตโนมัติตาม Checkpoint + บวก EXP)
- **Sprint 3 — Exam Engine & Anti-Cheating**
  - `src/lib/exam-engine.ts` — Safe recursive-descent math evaluator (ไม่ใช้ `eval`), deterministic PRNG (`mulberry32`), สุ่มตัวเลข Dynamic Math Parameters รายบุคคล, สลับข้อ/ตัวเลือก, Auto-grade `mc` / `fill` / `step` และคำนวณคะแนนสูงสุด (`computeBestScore`)
  - `/admin/exams` — สร้างข้อสอบ Pre/Post ผูกตัวชี้วัด สพฐ. พร้อม Preset และ Live Random Preview
  - `/admin/exam-control` — เปิด–ปิดห้องสอบรายห้อง, รหัส 4 หลัก, ติดตามสถานะและจำนวนครั้ง/วินาทีสลับหน้าจอแบบ Realtime, ปุ่ม **"เปิดเฉลยทั้งห้อง"**
  - `/exams/[sessionId]` — กรอกรหัส 4 หลัก, แสดงทีละ 1 ข้อ, ปิด Copy/Cut/Paste/คลิกขวา, จับเวลาตาม `started_at` จาก Server, Auto-save เรียลไทม์, `visibilitychange`/`blur` Tab-Switch Detection, สอบซ่อม Post-test รอบที่ 2 ยึดคะแนนสูงสุด และปลดล็อกเฉลยผ่าน Supabase Realtime
- **Sprint 4 — Photo Upload & Gemini AI Draft Grading**
  - `src/lib/image-compress.ts` & `PhotoWorkUploader.tsx` — สร้าง `paper_code` สุ่ม (`#M2-XXX`) ตัวใหญ่ชัดเจน, ย่อและบีบอัดรูปฝั่งเบราว์เซอร์ด้วย HTML5 Canvas เป็น JPEG **≤ 150 KB**
  - `/api/student/exams/[sessionId]/upload-photo` — อัปโหลดขึ้น Supabase Storage private bucket `student-work` แยกตาม `term_id/classroom_id/exam_id/`
  - [supabase/storage_setup.sql](./supabase/storage_setup.sql) — สร้าง private bucket `student-work` + RLS policy
  - `/api/grade-draft` — ตรวจสิทธิ์ Admin เท่านั้น, ส่งรูป + โจทย์ที่สุ่มตัวเลขแล้ว + รูบริก + `paper_code` ให้ Gemini API (`gemini-2.5-flash` / `GEMINI_MODEL`) คืน JSON `{ paper_code_matched, suggested_score, feedback_thai }`
  - `/admin/grading` (ขยายรูป Lightbox + ร่างคะแนน AI + ยืนยัน `final_score` คำนวณ `total_score` อัตโนมัติ) และ `/admin/storage-cleanup` (แสดงโควต้า 1 GB + ล้างเฉพาะรูปเก่า คงคะแนนไว้ครบ)
- **Sprint 5 — ปพ.5 / วPA Export & Gamification**
  - `/admin/reports` — Export Excel (`.xlsx`) ภาษาไทยสมบูรณ์ **2 ชีต**: ชีต 1 `ปพ.5` (แยกตามตัวชี้วัด สพฐ.) และชีต 2 `วPA เปรียบเทียบ` (Pre vs Post + พัฒนาการ + ค่าเฉลี่ย/ร้อยละห้อง)
  - `/profile` — ประวัติคะแนนย้อนหลังข้ามปีการศึกษา, ตั้งชื่อเล่น/อวตาร (10 Preset), แถบ EXP/เลเวล, เหรียญตรา 8 เหรียญ
  - `/leaderboard` — อันดับ EXP รายห้อง (**PDPA:** แสดงเฉพาะชื่อเล่นและอวตาร ไม่ดึง `full_name`/`student_code`)
  - `/rewards` & `/admin/rewards` + [supabase/sprint5_rewards_rpc.sql](./supabase/sprint5_rewards_rpc.sql) — ร้านค้าแลกสิทธิ์พร้อมฟังก์ชัน `approve_reward_redemption` (Atomic Transaction + `FOR UPDATE` กันแต้มติดลบ)
- **Sprint 6 — Polish, Security Audit & Pilot Launch Prep**
  - ตรวจครบทั้ง 33 API routes: ยืนยันการตรวจสิทธิ์ฝั่ง Server (`requireAdminApi` / `getVerifiedStudentSession`), ไม่ส่ง `answer_key_json` หรือ `room_code_4digit` ก่อน `reveal_answers = true`, กัน Path Traversal ใน `storage-cleanup`, กันรับ EXP Checkpoint ซ้ำผ่าน HTTP-only cookie
  - ปรับ Mobile UX (360px) ใน `globals.css`, `Navbar.tsx`, `StudentExamClient.tsx`, `YouTubeCheckpointPlayer.tsx`
  - เขียน [README.md](./README.md) ภาษาไทยครบทุกขั้นตอน

---

## 3. แผนผังไฟล์สำคัญ (Key File Map)

| หมวดหมู่ | ไฟล์ |
| :--- | :--- |
| **SQL / Supabase** | `supabase/schema.sql`, `supabase/seed_m2_m6_term2.sql`, `supabase/storage_setup.sql`, `supabase/sprint5_rewards_rpc.sql` |
| **Supabase & Auth** | `src/lib/supabase/{env,client,server,admin,proxy}.ts`, `src/proxy.ts`, `src/lib/auth/{admin,student}.ts`, `src/app/auth/callback/route.ts` |
| **Core Engines** | `src/lib/{curriculum,curriculum-server,exam-engine,exam-server,image-compress,gamification}.ts` |
| **Student Pages** | `/login`, `/dashboard`, `/library`, `/lessons/[id]`, `/exams/[sessionId]`, `/profile`, `/leaderboard`, `/rewards`, `/math-test` |
| **Admin Pages** | `/admin/login`, `/admin/students`, `/admin/curriculum`, `/admin/exams`, `/admin/exam-control`, `/admin/grading`, `/admin/reports`, `/admin/rewards`, `/admin/storage-cleanup` |
| **CI / Keep-Alive** | `.github/workflows/keep-alive.yml`, `src/app/api/health/route.ts` |

---

## 4. ข้อควรระวังทางเทคนิคและข้อกำหนดความปลอดภัย (Invariants)

1. **Next.js 16 Cache Components เปิดใช้งานอยู่:** Route Handlers ที่อ่านข้อมูลสดหรือ cookies ต้องเรียก `await connection()` และหน้า Page ที่ดึงข้อมูล runtime ต้องครอบด้วย `<Suspense>` (ดู `AGENTS.md` ก่อนแก้โค้ด)
2. **ห้ามเปิดเผย Secret ฝั่ง Client:** `SUPABASE_SERVICE_ROLE_KEY` และ `GEMINI_API_KEY` ใช้เฉพาะ Server API routes เท่านั้น
3. **ห้ามแก้ API Leaderboard ให้ส่งข้อมูลส่วนบุคคล:** คงการ `SELECT id, nickname, avatar_url, exp_points` เท่านั้น (ตามหลัก PDPA)
4. **ห้ามส่งเฉลยก่อนเปิดเฉลย:** API `/api/student/exams/[sessionId]` ต้องไม่คืน `answer_key_json` หรือ `room_code_4digit` และคืน `reveal_review` เฉพาะเมื่อ `reveal_answers === true`
5. **บน Windows PowerShell:** ใช้ `npm.cmd` แทน `npm` หาก execution policy บล็อก `npm.ps1`

---

## 5. สถานะโครงสร้างพื้นฐาน Cloud ปัจจุบัน (Live Provisioning)

> [!NOTE]
> ไม่บันทึกคีย์ลับใดๆ (`SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, หรือ publishable key) ไว้ในเอกสารนี้

### 5.1 Supabase (พร้อมใช้งานแล้ว)
- **Organization:** `ibrohem3160's Org` (`ibntnefwkykyppltdwkc`)
- **Project:** `math-by-krulaila` (Ref: `lkbbpbjsgdwwadoskbct`, Region: `ap-southeast-1`, Status: `ACTIVE_HEALTHY`)
- **Project URL:** `https://lkbbpbjsgdwwadoskbct.supabase.co`
- **ฐานข้อมูล & SQL:** รันครบทั้ง 4 สคริปต์แล้ว (`schema.sql`, `seed_m2_m6_term2.sql`, `storage_setup.sql`, `sprint5_rewards_rpc.sql`) และเปิด Realtime publication สำหรับ `public.exam_sessions`, `public.exam_attempts`
- **การอัปเกรดสิทธิ์ Admin:** อัปเดตฟังก์ชัน `private.is_admin()` ทั้งใน DB จริงและใน `supabase/schema.sql` (`0a317ed`) ให้รองรับหลายอีเมลคั่นด้วย comma (`,`) สอดคล้องกับ `src/lib/auth/admin.ts`
- **ข้อมูลที่ยืนยันแล้วใน DB:**
  - `academic_terms = 1` (`2/2569` active)
  - `subjects = 4` (`ค22102`, `ค22202`, `ค33102`, `ค33202`)
  - `obec_indicators = 13`, `lessons = 15`, `reward_items = 4`
  - `system_settings = 3` (`admin_email = "ibrohem3160@gmail.com"`, `cross_grade_library_enabled = true`, `default_student_pin = "1234"`)
- **Storage Bucket:** `student-work` (`public: false`, `file_size_limit: 524288` bytes)
- **Security Advisor:** `0` Errors, `1` Warning (`0029_authenticated_security_definer_function_executable` บน `public.approve_reward_redemption` — ตั้งใจคงไว้และมี guard ในฟังก์ชัน `current_user <> 'service_role' and not (select private.is_admin())` ดูรายละเอียด: https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable)

### 5.2 Vercel (สร้างโปรเจกต์แล้ว — รอเชื่อม GitHub & Deploy ครั้งแรก)
- **Team:** `RDAccOnine` (`team_fJJSqeRQwUQA5VwKIvjxcCg9`, plan `hobby`)
- **Project:** `math-by-krulaila` (ID: `prj_aV48h1VEvZDqrjSYZeAvYknSWS6o`, Framework: `nextjs`, Node: `26.x`)
- **สถานะ Deploy:** `live: false` (ยังไม่ได้เชื่อม GitHub repo เพราะทีมยังไม่ได้ติดตั้ง GitHub Integration บน Vercel)
- **Deployment Protection:** `ssoProtection: all_except_custom_domains` (ต้องปรับหากต้องการให้ GitHub Actions ยิง `/api/health` ได้โดยไม่ติดหน้าล็อกอิน Vercel)
- **Environment Variables ที่ตั้งค่าไว้แล้ว** (`production`, `preview`, `development`):
  - `NEXT_PUBLIC_SUPABASE_URL`
  - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
  - `NEXT_PUBLIC_ADMIN_EMAIL` (`ibrohem3160@gmail.com`)
  - `NEXT_PUBLIC_SITE_URL` (`https://math-by-krulaila.vercel.app`)

### 5.3 GitHub Actions Keep-Alive
- ตั้งค่า Repository Variable **`SITE_URL`** = `https://math-by-krulaila.vercel.app` บน `ibrohem3160/Math-By-KruLaila` เรียบร้อยแล้ว

---

## 6. สิ่งที่ต้องทำต่อ (Next Steps Checklist)

### 6.1 ตั้งค่า Supabase (เหลือเฉพาะ Auth)
- [x] สร้างโปรเจกต์ Supabase Free Tier (`math-by-krulaila` / `lkbbpbjsgdwwadoskbct`, `ap-southeast-1`)
- [x] รัน SQL ครบทั้ง 4 ไฟล์ (`schema.sql`, `seed_m2_m6_term2.sql`, `storage_setup.sql`, `sprint5_rewards_rpc.sql`)
- [x] เปิด Realtime สำหรับ `public.exam_sessions` และ `public.exam_attempts`
- [x] ตั้ง `system_settings.admin_email` เริ่มต้นเป็น `ibrohem3160@gmail.com` และรองรับหลายอีเมลคั่นด้วย `,`
- [ ] เปิด Google Sign-In ใน **Authentication → Providers → Google**
- [ ] ตั้งค่า **Authentication → URL Configuration**:
  - **Site URL:** `https://math-by-krulaila.vercel.app`
  - **Redirect URLs:** `https://math-by-krulaila.vercel.app/auth/callback`

### 6.2 Deploy ขึ้น Vercel & เปิดใช้งาน Keep-Alive
- [x] สร้างโปรเจกต์ Vercel `math-by-krulaila` (`prj_aV48h1VEvZDqrjSYZeAvYknSWS6o`) ภายใต้ทีม `RDAccOnine`
- [x] ตั้งค่า Env 4 ตัวแรก (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_ADMIN_EMAIL`, `NEXT_PUBLIC_SITE_URL`)
- [x] เพิ่มตัวแปร `SITE_URL` ใน GitHub → **Settings → Secrets and variables → Actions**
- [ ] เชื่อมต่อ GitHub Integration บน Vercel (**Settings → Git** → เลือก `ibrohem3160/Math-By-KruLaila`, branch `main`) **หรือ** Deploy ผ่าน CLI (`npx.cmd vercel login` แล้ว `npx.cmd vercel --prod`)
- [ ] เพิ่ม Secret Env บน Vercel แล้วกด **Redeploy**:
  - `SUPABASE_SERVICE_ROLE_KEY` *(Server-only)*
  - `GEMINI_API_KEY` *(Server-only)*
  - `GEMINI_MODEL` *(Optional, default `gemini-2.5-flash`)*
- [ ] ปรับ **Deployment Protection** ของ Vercel (ปัจจุบันเป็น `ssoProtection: all_except_custom_domains`) เพื่อไม่ให้ GitHub Actions ติดหน้าล็อกอิน Vercel เวลายิง `/api/health` (หรือใช้ custom domain / bypass secret)
- [ ] กด **Run workflow** ในแท็บ GitHub Actions เพื่อยืนยันว่า `/api/health` ตอบ `200 OK`

### 6.3 เพิ่มอีเมลคุณครูลัยลาเป็น Admin ร่วม (ทำเมื่อพร้อม)
- [ ] อัปเดตอีเมลแบบคั่นด้วย comma (ไม่เว้นวรรคเกินจำเป็น) ทั้ง **2 ที่**:
  1. **Vercel Env:** `NEXT_PUBLIC_ADMIN_EMAIL` = `ibrohem3160@gmail.com,<อีเมลคุณครูลัยลา>` แล้ว Redeploy
  2. **Supabase DB:** `public.system_settings` แถว `key = 'admin_email'` ให้เป็นค่าเดียวกัน (เช่น `ibrohem3160@gmail.com,<อีเมลคุณครูลัยลา>`)

### 6.4 เตรียมข้อมูลนำร่องเทอม 2/2569 (ม.2 & ม.6)
- [ ] `/admin/students`: สร้างห้องเรียน ม.2 และ ม.6 → นำเข้ารายชื่อนักเรียนจาก Excel (`.xlsx`)
- [ ] `/admin/curriculum`: ใส่ลิงก์ YouTube (Unlisted), คลิปเสริม, Checkpoints, Desmos/GeoGebra, Drive PDF, NotebookLM Audio และ Gemini Gem ประจำบท
- [ ] `/admin/exams`: สร้างชุดข้อสอบ Pre-test / Post-test (ตั้ง Dynamic Math Parameters และรูบริกสำหรับข้อ `photo`)

### 6.5 ทดสอบ End-to-End QA ก่อนเปิดใช้จริง
- [ ] ทดสอบล็อกอินซ้อน 2 เครื่อง → เครื่องเก่าต้องถูกดีดออกทันที (`/login?reason=session_replaced`)
- [ ] ทดสอบหน้าบทเรียน → คลิปหยุดตรง Checkpoint และบวก EXP ถูกต้อง
- [ ] ทดสอบห้องสอบ → กรอกรหัส 4 หลัก, รีเฟรชกลางคันคำตอบไม่หาย, สลับแท็บแล้วตัวเลขขึ้นฝั่ง `/admin/exam-control`, ครูกดเปิดเฉลยแล้วหน้าเด็กอัปเดตทันที
- [ ] ทดสอบอัปโหลดรูปจากมือถือ → ไฟล์ถูกบีบอัด ≤ 150 KB, Gemini ตรวจร่างคืน JSON ถูกต้อง, ล้างรูปเก่าแล้วคะแนนใน DB ยังอยู่ครบ
- [ ] ทดสอบ Export Excel `.xlsx` ภาษาไทยครบ 2 ชีต (`ปพ.5` และ `วPA เปรียบเทียบ`)
- [ ] ทดสอบร้านค้าแลกสิทธิ์ → ส่งคำขอ, ครูอนุมัติแล้วแต้มหักถูกต้องและไม่ติดลบ

### 6.6 ไอเดียพัฒนาต่อยอดในอนาคต (Backlog / Optional)
- [ ] เพิ่ม Seed หลักสูตรและบทเรียนให้ครบ **ม.1, ม.3, ม.4, ม.5**
- [ ] สร้างตาราง `checkpoint_completions` ใน DB เพื่อกันรับ EXP ซ้ำข้ามอุปกรณ์/ล้างคุกกี้
- [ ] เพิ่มหน้า/ฟอร์มให้นักเรียน **เปลี่ยนรหัส PIN ด้วยตัวเอง** ได้ใน `/profile`
- [ ] เพิ่ม **Rate Limiting** ใน `/api/auth/student/login` กันการเดา PIN ซ้ำรัวๆ

---

## 7. คำสั่งที่ใช้บ่อย (Quick Commands)

```bash
npm install        # ติดตั้งแพ็กเกจ (บน PowerShell ใช้ npm.cmd)
npm run dev        # รันเซิร์ฟเวอร์พัฒนา http://localhost:3000
npm run lint       # ตรวจสอบ ESLint
npm run build      # ตรวจสอบ TypeScript และ Production Build
```
