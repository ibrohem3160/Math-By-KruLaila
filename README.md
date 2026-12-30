# คณิตศาสตร์ Byครูลัยลา

ระบบการเรียนการสอนคณิตศาสตร์ออนไลน์สำหรับนักเรียนระดับชั้น ม.1–ม.6 (นำร่องเทอม 2/2569 ระดับชั้น ม.2 และ ม.6 ตามหลักสูตร สพฐ.) สร้างด้วยสถาปัตยกรรม **Zero-Card Stack** ฟรี 100%

รายละเอียดสเปกฉบับเต็มอยู่ในไฟล์ [SPEC.md](./SPEC.md)

## เทคโนโลยีหลัก (Sprint 0 Foundation)

- **Next.js (App Router, TypeScript)** + **Tailwind CSS** (Clean Modern, Dark/Light Mode Toggle, ฟอนต์ภาษาไทย `Prompt` และ `Sarabun`)
- **KaTeX** (`MathRenderer` รองรับสมการทั้ง inline `$...$` และ display `$$...$$`)
- **Supabase** (`@supabase/supabase-js` + `@supabase/ssr` สำหรับ Browser, Server และ Next.js Proxy)
- **GitHub Actions Keep-Alive Cron** (`.github/workflows/keep-alive.yml` เรียก `/api/health` ทุก 3 วัน)

## การเริ่มต้นใช้งานในเครื่อง

1. ติดตั้งแพ็กเกจ:
   ```bash
   npm install
   ```
2. คัดลอกไฟล์ตัวแปรสภาพแวดล้อมแล้วกรอกค่าจริง:
   ```bash
   cp .env.example .env.local
   ```
3. รันเซิร์ฟเวอร์พัฒนา:
   ```bash
   npm run dev
   ```
4. เปิดดูหน้าสำคัญ:
   - หน้าแรก: `http://localhost:3000`
   - หน้าทดสอบสมการ KaTeX: `http://localhost:3000/math-test`
   - Health Check Endpoint: `http://localhost:3000/api/health`

## การตั้งค่า Keep-Alive Cron บน GitHub

ตั้งค่าตัวแปร `SITE_URL` ใน **GitHub Repository → Settings → Secrets and variables → Actions** (เช่น `https://your-app.vercel.app`) เพื่อให้ workflow `.github/workflows/keep-alive.yml` เรียก `GET /api/health` อัตโนมัติทุก 3 วัน
