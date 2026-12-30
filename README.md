# คณิตศาสตร์ Byครูลัยลา

ระบบการเรียนการสอนและสอบคณิตศาสตร์ออนไลน์สำหรับนักเรียนระดับชั้น ม.1–ม.6 (นำร่องเทอม 2/2569 ระดับชั้น **ม.2 และ ม.6** ตามหลักสูตร สพฐ./สสวท.) พัฒนาด้วยสถาปัตยกรรม **Zero-Card Stack (ฟรี 100% ไม่ผูกบัตรเครดิต)**

> รายละเอียดสเปกและแผนแม่บทฉบับเต็มดูได้ที่ไฟล์ [SPEC.md](./SPEC.md)

---

## ฟีเจอร์หลักที่พัฒนาเสร็จสมบูรณ์ (Sprint 0 – Sprint 6)

- **UI / UX:** Next.js (App Router, TypeScript) + Tailwind CSS โทน Clean Modern, **Dark/Light Mode Toggle**, ฟอนต์ภาษาไทย (`Prompt` & `Sarabun`), รองรับมือถือ 360px / iPad / คอมพิวเตอร์โรงเรียน
- **สมการคณิตศาสตร์คมชัด (KaTeX):** คอมโพเนนต์ `MathRenderer` รองรับทั้ง inline (`$...$`) และ display (`$$...$$`) ไม่ล้นจอมือถือ
- **Dual Authentication & Single Active Session:**
  - **คุณครู (Admin):** Google Sign-In ผ่าน Supabase Auth ตรวจสอบ Whitelist อีเมลใน `NEXT_PUBLIC_ADMIN_EMAIL`
  - **นักเรียน:** `รหัสนักเรียน + PIN` (bcrypt hash) พร้อม HTTP-only cookie + `active_session_token` (ล็อกอินซ้อนเครื่องเก่าหลุดทันที)
- **ระบบการเรียนรู้แบบ Hybrid:**
  - ห้องเรียนของฉัน (`/dashboard`): เฉพาะรายวิชาและห้องสอบของชั้นเรียนตัวเอง
  - คลังทบทวน ม.1–ม.6 (`/library`): ดูวิดีโอ ชีท และกราฟข้ามชั้นได้ (ไม่นับคะแนน ปพ.5 และมีสวิตช์เปิด-ปิดใน Admin)
  - หน้าบทเรียน (`/lessons/[id]`): YouTube IFrame Player API หยุดอัตโนมัติตาม **Interactive Video Checkpoint** (ตอบถูกได้ EXP), Desmos/GeoGebra iframe, ชีท PDF Google Drive, เสียง NotebookLM และติวเตอร์ AI (Gemini Gem)
- **ระบบสอบป้องกันการลอก 3 ชั้น (`/exams/[sessionId]` & `/admin/exam-control`):**
  - รองรับปรนัย (`mc`), เติมคำ (`fill`), แสดงขั้นตอนเติมคำ (`step`), แนบรูปกราฟ และอัปโหลดรูปสมุดวิธีทำ (`photo`)
  - สุ่มตัวเลขในโจทย์รายบุคคล (**Dynamic Math Parameters**), สลับข้อ/ตัวเลือก, แสดงทีละข้อ, ปิด Copy-Paste/คลิกขวา
  - รหัสเปิดห้องสอบ 4 หลัก, จับเวลาจาก Server, **Auto-save** ลงฐานข้อมูลทุกครั้งที่เปลี่ยนคำตอบ, **Tab-Switch Detection**, สอบซ่อม Post-test ยึดคะแนนสูงสุด และเปิดเฉลยพร้อมกันทั้งห้องผ่าน **Supabase Realtime**
- **อัปโหลดรูปสมุด & ตรวจร่างด้วย Gemini AI (`/admin/grading` & `/admin/storage-cleanup`):**
  - สร้างรหัสกระดาษสุ่ม (`#M2-XXX`), ย่อรูปฝั่งเบราว์เซอร์ด้วย HTML5 Canvas ให้ **≤ 150 KB (JPEG)** อัปขึ้น private bucket `student-work`
  - ปุ่ม **"ให้ Gemini ช่วยตรวจร่างเบื้องต้น"** (`/api/grade-draft`) เช็กโค้ดมุมกระดาษ อ่านลายมือเทียบตัวเลขสุ่มและรูบริก เสนอคะแนนให้ครูยืนยัน
  - หน้าล้างพื้นที่ Storage หลังปิดเทอม (ลบเฉพาะไฟล์รูป คงคะแนนใน PostgreSQL ครบ 100%)
- **รายงาน ปพ.5 / วPA & Gamification (`/admin/reports`, `/profile`, `/leaderboard`, `/rewards`, `/admin/rewards`):**
  - Export Excel (`.xlsx`) ภาษาไทยสมบูรณ์ **2 ชีตในไฟล์เดียว**: ชีต `ปพ.5` (แยกตามตัวชี้วัด สพฐ.) และชีต `วPA เปรียบเทียบ` (Pre vs Post + พัฒนาการ + ค่าเฉลี่ยห้อง)
  - โปรไฟล์เลือกชื่อเล่น/อวตาร, EXP/เลเวล/เหรียญตรา, **Leaderboard รายห้อง** (แสดงเฉพาะชื่อเล่นและอวตารตามหลัก PDPA) และร้านค้าแลกสิทธิ์แบบ **Atomic Transaction** กันแต้มติดลบ

---

## ขั้นตอนที่ 1: ตั้งค่า Supabase (Database, Auth, Storage & Realtime)

1. สร้างโปรเจกต์ใหม่บน [Supabase](https://supabase.com/) (Free Tier ไม่ต้องผูกบัตร)
2. ไปที่ **SQL Editor → New query** แล้วรันไฟล์ SQL ตามลำดับดังนี้:
   1. [supabase/schema.sql](./supabase/schema.sql) — สร้างตารางหลัก 14 ตาราง, Foreign Keys, Indexes และ Row Level Security (RLS)
   2. [supabase/seed_m2_m6_term2.sql](./supabase/seed_m2_m6_term2.sql) — เพิ่มหลักสูตรนำร่อง สสวท. เทอม 2/2569 (ม.2 พื้นฐาน `ค22102` 5 บท + เพิ่มเติม `ค22202`, ม.6 พื้นฐาน `ค33102` 3 บท + เพิ่มเติม `ค33202` 4 บท)
   3. [supabase/storage_setup.sql](./supabase/storage_setup.sql) — สร้าง private storage bucket ชื่อ **`student-work`** พร้อม RLS policy สำหรับ Admin
   4. [supabase/sprint5_rewards_rpc.sql](./supabase/sprint5_rewards_rpc.sql) — สร้างฟังก์ชัน `approve_reward_redemption` (Atomic Transaction กันแต้มติดลบ) และของรางวัลตัวอย่าง
3. อัปเดตอีเมลคุณครูลัยลาในตาราง `system_settings` (รันใน SQL Editor):
   ```sql
   update public.system_settings
   set value = '"your-teacher-email@gmail.com"'::jsonb
   where key = 'admin_email';
   ```
4. *(แนะนำสำหรับ Realtime เสริม)* เปิด Postgres Changes สำหรับห้องควบคุมการสอบ:
   ```sql
   alter publication supabase_realtime add table public.exam_sessions, public.exam_attempts;
   ```
5. ตั้งค่า **Google Sign-In** ที่ **Authentication → Providers → Google** และเพิ่ม Redirect URL ที่ **Authentication → URL Configuration**:
   - Local: `http://localhost:3000/auth/callback`
   - Production: `https://your-app.vercel.app/auth/callback`

---

## ขั้นตอนที่ 2: ตั้งค่า Environment Variables (Local & Vercel)

คัดลอกไฟล์ `.env.example` เป็น `.env.local` (สำหรับรันในเครื่อง) หรือกรอกใน **Vercel Dashboard → Project Settings → Environment Variables**

| ชื่อตัวแปร | สิทธิ์ / การใช้งาน | รายละเอียด |
| :--- | :--- | :--- |
| `NEXT_PUBLIC_SUPABASE_URL` | Client & Server | Project URL จาก Supabase Settings → API / Connect |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Client & Server | Publishable Key (`sb_publishable_...`) — หรือใช้ `NEXT_PUBLIC_SUPABASE_ANON_KEY` (legacy) |
| `SUPABASE_SERVICE_ROLE_KEY` | **Server-only** | Service Role Key สำหรับ Student Auth (PIN/Session), Upload รูป และ Admin API *(ห้ามใส่ `NEXT_PUBLIC_`)* |
| `NEXT_PUBLIC_ADMIN_EMAIL` | Client & Server | อีเมล Google ของคุณครูลัยลา (คั่นด้วย `,` ได้หากมีมากกว่า 1 อีเมล) |
| `GEMINI_API_KEY` | **Server-only** | API Key จาก Google AI Studio สำหรับ `/api/grade-draft` |
| `GEMINI_MODEL` | **Server-only** *(ไม่บังคับ)* | ค่าเริ่มต้นคือ `gemini-2.5-flash` |
| `NEXT_PUBLIC_SITE_URL` | Client & Server | โดเมนจริงของเว็บ เช่น `https://your-app.vercel.app` |

---

## ขั้นตอนที่ 3: Deploy บน Vercel & เปิดใช้งาน GitHub Actions Keep-Alive

1. Push โค้ดขึ้น GitHub Repository (`https://github.com/ibrohem3160/Math-By-KruLaila.git`)
2. Import โปรเจกต์ใน [Vercel](https://vercel.com/) → ตั้งค่า Environment Variables ให้ครบตามตารางด้านบน → กด **Deploy**
3. หลัง Deploy เสร็จ ให้คัดลอก URL จริง (เช่น `https://math-by-krulaila.vercel.app`) ไปเพิ่มใน:
   - **Supabase** → Authentication → URL Configuration (`Site URL` และ `Redirect URLs` `/auth/callback`)
   - **GitHub Repository** → **Settings → Secrets and variables → Actions** → เพิ่ม Variable หรือ Secret ชื่อ **`SITE_URL`**
4. ตรวจสอบไฟล์ [.github/workflows/keep-alive.yml](./.github/workflows/keep-alive.yml) — ระบบจะยิง `GET ${SITE_URL}/api/health` ทุก **3 วัน** (`0 3 */3 * *`) เพื่อกัน Supabase Free Tier พักระบบอัตโนมัติ (สามารถกด **Run workflow** ทดสอบเองได้ทันทีในแท็บ Actions)

---

## การรันและทดสอบในเครื่อง (Local Development)

```bash
npm install
cp .env.example .env.local   # กรอกค่าจริงใน .env.local
npm run dev                  # เปิดที่ http://localhost:3000
npm run lint                 # ตรวจสอบ ESLint
npm run build                # ตรวจสอบ TypeScript และ Production Build
```

---

## แผนผังหน้าหลักของระบบ

### ฝั่งนักเรียน
- `/login` — เข้าสู่ระบบด้วยรหัสนักเรียน + PIN
- `/dashboard` — ห้องเรียนของฉัน & ห้องสอบที่เปิดอยู่
- `/library` — คลังทบทวนข้ามระดับชั้น ม.1–ม.6
- `/lessons/[id]` — หน้าเรียนบทเรียน + Interactive Video Checkpoints
- `/exams/[sessionId]` — ห้องสอบออนไลน์ (สุ่มตัวเลข, Auto-save, Tab-switch, อัปโหลดรูป ≤ 150 KB)
- `/profile` — โปรไฟล์ เลือกชื่อเล่น/อวตาร, EXP/เลเวล, เหรียญตรา และประวัติคะแนน
- `/leaderboard` — อันดับคะแนน EXP รายห้อง (PDPA: เฉพาะชื่อเล่น + อวตาร)
- `/rewards` — ร้านค้าแลกสิทธิ์พิเศษ

### ฝั่งคุณครู (Admin)
- `/admin/login` — เข้าสู่ระบบด้วย Google Sign-In (Whitelist)
- `/admin/students` — จัดการปีการศึกษา, ห้องเรียน, นำเข้า Excel `.xlsx` และรีเซ็ต PIN
- `/admin/curriculum` — จัดการรายวิชา, ตัวชี้วัด สพฐ., บทเรียน และสวิตช์เปิด-ปิดคลังทบทวนข้ามชั้น
- `/admin/exams` — คลังข้อสอบ Pre/Post, Dynamic Math Parameters และเกณฑ์รูบริก
- `/admin/exam-control` — ห้องควบคุมการสอบ Realtime (รหัส 4 หลัก, Tab-switch สด, เปิดเฉลยทั้งห้อง)
- `/admin/grading` — ศูนย์ตรวจวิธีทำด้วย Gemini AI และยืนยันคะแนนสุทธิ
- `/admin/reports` — Export Excel `.xlsx` 2 ชีต (`ปพ.5` และ `วPA เปรียบเทียบ`)
- `/admin/rewards` — จัดการของรางวัลและอนุมัติคำขอแลกสิทธิ์
- `/admin/storage-cleanup` — ตรวจสอบพื้นที่ 1 GB และล้างไฟล์รูปเก่าหลังปิดเทอม
