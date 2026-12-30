import Link from "next/link";
import {
  Activity,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Database,
  MoonStar,
  Sigma,
  Sparkles,
} from "lucide-react";
import { MathRenderer } from "@/components/MathRenderer";

const SPRINT_ZERO_ITEMS = [
  {
    icon: MoonStar,
    title: "Clean Modern UI + Dark/Light Mode",
    description:
      "รองรับการสลับธีมมืด–สว่างแบบไม่กะพริบ พร้อมฟอนต์ภาษาไทย Prompt & Sarabun อ่านสบายตาบนมือถือ iPad และคอมพิวเตอร์",
  },
  {
    icon: Sigma,
    title: "KaTeX MathRenderer (Inline & Display)",
    description:
      "เรนเดอร์สมการคณิตศาสตร์คมชัดทั้งในประโยค ($...$) และแบบบล็อก ($$...$$) พร้อมหน้าทดสอบและ Playground พิมพ์สมการสด",
  },
  {
    icon: Database,
    title: "Supabase SSR & Client Helpers",
    description:
      "เตรียมโครงสร้าง @supabase/supabase-js และ @supabase/ssr สำหรับ Browser, Server Component และ Next.js Proxy",
  },
  {
    icon: Activity,
    title: "Health API & Keep-Alive Cron",
    description:
      "มี /api/health ยิง query เบาๆ ไปยัง Supabase พร้อม GitHub Actions เรียกอัตโนมัติทุก 3 วัน กัน Free Tier พักระบบ",
  },
];

const PILOT_CURRICULUM = [
  {
    level: "ม.2 พื้นฐาน (ค22102)",
    badge: "เทอม 2/2569",
    topics: [
      "บทที่ 1 สถิติ (2) — ค 3.1 ม.2/1",
      "บทที่ 2 ความเท่ากันทุกประการ — ค 2.2 ม.2/4",
      "บทที่ 3 เส้นขนาน — ค 2.2 ม.2/2",
      "บทที่ 4 การให้เหตุผลทางเรขาคณิต — ค 2.2 ม.2/1",
      "บทที่ 5 การแยกตัวประกอบพหุนามดีกรีสอง — ค 1.2 ม.2/2",
    ],
  },
  {
    level: "ม.6 พื้นฐาน & เพิ่มเติม (ค33202)",
    badge: "เทอม 2/2569",
    topics: [
      "บทที่ 1 ความหมายของสถิติศาสตร์และข้อมูล — ค 3.1 ม.6/1",
      "บทที่ 2 การวิเคราะห์และนำเสนอข้อมูลเชิงคุณภาพ",
      "บทที่ 3 การวิเคราะห์และนำเสนอข้อมูลเชิงปริมาณ",
      "บทที่ 4 ตัวแปรสุ่มและการแจกแจงความน่าจะเป็น (เพิ่มเติม)",
    ],
  },
];

export default function HomePage() {
  return (
    <div className="mx-auto max-w-6xl space-y-12 px-4 py-10 sm:px-6 sm:py-16">
      {/* Hero Section */}
      <section className="grid items-center gap-8 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            พร้อมนำร่องใช้งานจริง เทอม 2/2569 (ครบ Sprint 0–6)
          </div>

          <h1 className="font-heading text-3xl font-bold leading-tight tracking-tight text-foreground sm:text-5xl">
            ห้องเรียนออนไลน์{" "}
            <span className="text-accent">คณิตศาสตร์ Byครูลัยลา</span>
          </h1>

          <p className="max-w-xl text-base leading-relaxed text-muted sm:text-lg">
            แพลตฟอร์มการเรียนการสอนคณิตศาสตร์ ม.1–ม.6 โครงสร้าง Zero-Card Stack
            ฟรี 100% นำร่องใช้งานจริงเทอม 2/2569 สำหรับระดับชั้น ม.2 และ ม.6
            ตามหลักสูตร สพฐ.
          </p>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/login"
              className="inline-flex items-center gap-2 rounded-xl bg-accent px-5 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-accent-hover"
            >
              เข้าสู่ระบบนักเรียน (รหัส + PIN)
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>

            <Link
              href="/admin/login"
              className="inline-flex items-center gap-2 rounded-xl border border-border bg-surface px-5 py-3 text-sm font-semibold text-foreground shadow-xs transition-colors hover:bg-surface-muted"
            >
              สำหรับคุณครู (Admin)
            </Link>

            <Link
              href="/math-test"
              className="inline-flex items-center gap-2 rounded-xl border border-border bg-surface px-4 py-3 text-sm font-medium text-muted shadow-xs transition-colors hover:bg-surface-muted hover:text-foreground"
            >
              <Sigma className="h-4 w-4 text-accent" aria-hidden="true" />
              ทดสอบสมการ KaTeX
            </Link>

            <a
              href="/api/health"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-xl border border-border bg-surface px-4 py-3 text-sm font-medium text-muted shadow-xs transition-colors hover:bg-surface-muted hover:text-foreground"
            >
              <Activity className="h-4 w-4 text-emerald-500" aria-hidden="true" />
              /api/health
            </a>
          </div>
        </div>

        {/* Live Math Preview Card */}
        <div className="lg:col-span-5">
          <div className="rounded-2xl border border-border bg-surface p-6 shadow-sm">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <span className="font-heading text-sm font-semibold text-foreground">
                ตัวอย่างการแสดงผลสมการ KaTeX
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                คมชัดทุกหน้าจอ
              </span>
            </div>

            <div className="mt-4 space-y-4">
              <MathRenderer
                className="text-sm text-muted"
                content="จากสมการกำลังสอง $ax^2 + bx + c = 0$ เมื่อ $a \neq 0$ จะได้คำตอบคือ:"
              />

              <div className="rounded-xl border border-border bg-background px-4 py-4">
                <MathRenderer
                  mode="display"
                  content="x = \frac{-b \pm \sqrt{b^2-4ac}}{2a}"
                  className="text-lg text-foreground"
                />
              </div>

              <div className="rounded-xl bg-surface-muted p-3.5 text-xs text-muted">
                <MathRenderer content="ลองกดปุ่มเปลี่ยนธีมด้านขวาบนเพื่อทดสอบสมการทั้งใน Light Mode และ Dark Mode ได้ทันที เช่น $\sum_{i=1}^{n} x_i$ และ $P(X=k)$" />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Sprint 0 Foundation Features */}
      <section className="space-y-5">
        <div>
          <h2 className="font-heading text-xl font-bold text-foreground sm:text-2xl">
            โครงสร้างพื้นฐานที่ติดตั้งแล้วใน Sprint 0
          </h2>
          <p className="mt-1 text-sm text-muted">
            เตรียมความพร้อมก่อนเข้าสู่ Sprint 1 (Database Schema &amp; Dual Auth)
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {SPRINT_ZERO_ITEMS.map(({ icon: Icon, title, description }) => (
            <div
              key={title}
              className="rounded-2xl border border-border bg-surface p-5 shadow-xs transition-colors hover:border-accent/40"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent-soft text-accent">
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <h3 className="mt-4 font-heading text-base font-semibold text-foreground">
                {title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">
                {description}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Pilot Scope Overview */}
      <section className="space-y-5">
        <div className="flex items-center gap-2">
          <BookOpen className="h-5 w-5 text-accent" aria-hidden="true" />
          <h2 className="font-heading text-xl font-bold text-foreground sm:text-2xl">
            ขอบเขตหลักสูตรนำร่อง (Pilot Scope เทอม 2/2569)
          </h2>
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          {PILOT_CURRICULUM.map((course) => (
            <div
              key={course.level}
              className="rounded-2xl border border-border bg-surface p-6 shadow-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-heading text-lg font-semibold text-foreground">
                  {course.level}
                </h3>
                <span className="rounded-full bg-accent-soft px-3 py-1 text-xs font-semibold text-accent">
                  {course.badge}
                </span>
              </div>
              <ul className="mt-4 space-y-2.5 text-sm text-muted">
                {course.topics.map((topic) => (
                  <li key={topic} className="flex items-start gap-2">
                    <CheckCircle2
                      className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500"
                      aria-hidden="true"
                    />
                    <span>{topic}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
