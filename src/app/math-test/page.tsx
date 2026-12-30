import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, Sigma } from "lucide-react";
import { MathRenderer } from "@/components/MathRenderer";
import { MathPlayground } from "@/components/MathPlayground";

export const metadata: Metadata = {
  title: "ทดสอบสมการ KaTeX",
  description:
    "หน้าทดสอบคอมโพเนนต์ MathRenderer สำหรับเรนเดอร์สมการคณิตศาสตร์แบบ inline และ display ด้วย KaTeX",
};

const SAMPLE_CARDS = [
  {
    grade: "สูตรมาตรฐาน (ทดสอบหลัก)",
    indicator: "สมการกำลังสองตัวแปรเดียว",
    title: "สูตรหาคำตอบสมการกำลังสอง (Quadratic Formula)",
    inlineNote:
      "กำหนดสมการ $ax^2 + bx + c = 0$ เมื่อ $a, b, c \\in \\mathbb{R}$ และ $a \\neq 0$ จะได้ค่า $x$ จากสูตร:",
    displayFormula: "x = \\frac{-b \\pm \\sqrt{b^2-4ac}}{2a}",
    rawLatex: "$$x = \\frac{-b \\pm \\sqrt{b^2-4ac}}{2a}$$",
  },
  {
    grade: "ม.2 พื้นฐาน (ค22102) • บทที่ 5",
    indicator: "ค 1.2 ม.2/2",
    title: "การแยกตัวประกอบของพหุนามดีกรีสอง",
    inlineNote:
      "พหุนามในรูป $x^2 + bx + c$ สามารถแยกเป็นผลคูณของพหุนามดีกรีหนึ่ง เช่น ผลต่างกำลังสอง $A^2 - B^2 = (A - B)(A + B)$",
    displayFormula: "2x^2 + 7x + 3 = (2x + 1)(x + 3)",
    rawLatex: "$$2x^2 + 7x + 3 = (2x + 1)(x + 3)$$",
  },
  {
    grade: "ม.2 พื้นฐาน (ค22102) • บทที่ 2–3",
    indicator: "ค 2.2 ม.2/2 & ม.2/4",
    title: "ความเท่ากันทุกประการและเส้นขนาน",
    inlineNote:
      "ถ้า $\\triangle ABC \\cong \\triangle DEF$ แบบ ด้าน-มุม-ด้าน (ด.ม.ด.) แล้วจะได้ $\\overline{AB} = \\overline{DE}$ และ $\\angle ABC = \\angle DEF$",
    displayFormula: "\\angle 1 + \\angle 2 = 180^\\circ \\iff \\overleftrightarrow{AB} \\parallel \\overleftrightarrow{CD}",
    rawLatex:
      "$$\\angle 1 + \\angle 2 = 180^\\circ \\iff \\overleftrightarrow{AB} \\parallel \\overleftrightarrow{CD}$$",
  },
  {
    grade: "ม.6 พื้นฐาน & เพิ่มเติม • สถิติ",
    indicator: "ค 3.1 ม.6/1",
    title: "ค่าเฉลี่ยเลขคณิตและส่วนเบี่ยงเบนมาตรฐาน",
    inlineNote:
      "เมื่อข้อมูลกลุ่มตัวอย่างคือ $x_1, x_2, \\dots, x_n$ ค่าเฉลี่ยเลขคณิตคือ $\\bar{x} = \\frac{1}{n}\\sum_{i=1}^{n} x_i$ และส่วนเบี่ยงเบนมาตรฐานคือ:",
    displayFormula: "s = \\sqrt{\\frac{\\sum_{i=1}^{n}(x_i - \\bar{x})^2}{n - 1}}",
    rawLatex: "$$s = \\sqrt{\\frac{\\sum_{i=1}^{n}(x_i - \\bar{x})^2}{n - 1}}$$",
  },
  {
    grade: "ม.6 เพิ่มเติม (ค33202) • บทที่ 4",
    indicator: "ตัวแปรสุ่มและการแจกแจงความน่าจะเป็น",
    title: "การแจกแจงทวินามและการแจกแจงปกติมาตรฐาน",
    inlineNote:
      "แปลงค่าตัวแปรสุ่มปกติ $X \\sim N(\\mu, \\sigma^2)$ เป็นคะแนนมาตรฐาน $Z = \\frac{X - \\mu}{\\sigma}$ และฟังก์ชันความหนาแน่นคือ:",
    displayFormula:
      "P(X = k) = \\binom{n}{k} p^k (1-p)^{n-k}, \\quad f(z) = \\frac{1}{\\sqrt{2\\pi}} e^{-\\frac{z^2}{2}}",
    rawLatex:
      "$$P(X = k) = \\binom{n}{k} p^k (1-p)^{n-k}, \\quad f(z) = \\frac{1}{\\sqrt{2\\pi}} e^{-\\frac{z^2}{2}}$$",
  },
];

export default function MathTestPage() {
  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6 sm:py-12">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-2">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-accent hover:underline"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            กลับหน้าแรก
          </Link>
          <div className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent-soft text-accent">
              <Sigma className="h-5 w-5" aria-hidden="true" />
            </span>
            <h1 className="font-heading text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              ทดสอบการแสดงผลสมการ KaTeX
            </h1>
          </div>
          <p className="max-w-2xl text-sm text-muted sm:text-base">
            ตรวจสอบความคมชัดของคอมโพเนนต์{" "}
            <code className="rounded bg-surface-muted px-1.5 py-0.5 text-xs font-mono text-foreground">
              MathRenderer
            </code>{" "}
            ทั้งรูปแบบ Inline ({"$...$"}) และ Display ({"$$...$$"})
            รองรับการใช้งานทั้ง Light Mode และ Dark Mode สำหรับบทเรียนและข้อสอบ
            ม.2 และ ม.6
          </p>
        </div>

        <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
          KaTeX Engine พร้อมใช้งาน
        </div>
      </div>

      {/* Highlight Card: สูตรกำลังสองตามโจทย์ Sprint 0 */}
      <section className="rounded-2xl border-2 border-accent/30 bg-surface p-6 shadow-sm sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="rounded-full bg-accent-soft px-3 py-1 text-xs font-semibold text-accent">
            ตัวอย่างหลัก Sprint 0 — Inline &amp; Display
          </span>
          <span className="font-mono text-xs text-muted">
            \frac&#123;-b \pm \sqrt&#123;b^2-4ac&#125;&#125;&#123;2a&#125;
          </span>
        </div>

        <div className="mt-4 space-y-4">
          <MathRenderer
            className="text-base text-foreground sm:text-lg"
            content="แบบ Inline ในประโยคภาษาไทย: รากของสมการ $ax^2 + bx + c = 0$ คือ $x = \frac{-b \pm \sqrt{b^2-4ac}}{2a}$ เมื่อค่าดิสคริมิแนนต์ $\Delta = b^2 - 4ac \ge 0$"
          />

          <div className="rounded-xl border border-border bg-background px-4 py-5 text-center">
            <p className="mb-2 text-xs font-medium uppercase tracking-wider text-muted">
              Display Mode ($$...$$)
            </p>
            <MathRenderer
              mode="display"
              content="\frac{-b \pm \sqrt{b^2-4ac}}{2a}"
              className="text-xl text-foreground sm:text-2xl"
            />
          </div>
        </div>
      </section>

      {/* Sample Curriculum Cards */}
      <section className="space-y-4">
        <h2 className="font-heading text-xl font-semibold text-foreground">
          ตัวอย่างสมการตามหลักสูตรนำร่อง สสวท. เทอม 2/2569 (ม.2 &amp; ม.6)
        </h2>

        <div className="grid gap-5 md:grid-cols-2">
          {SAMPLE_CARDS.map((card) => (
            <article
              key={card.title}
              className="flex flex-col justify-between rounded-2xl border border-border bg-surface p-5 shadow-xs transition-colors hover:border-accent/40"
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-medium text-accent">{card.grade}</span>
                  <span className="rounded-md bg-surface-muted px-2 py-0.5 text-muted">
                    {card.indicator}
                  </span>
                </div>
                <h3 className="mt-2 font-heading text-base font-semibold text-foreground">
                  {card.title}
                </h3>

                <div className="mt-3 text-sm text-muted">
                  <MathRenderer content={card.inlineNote} />
                </div>

                <div className="mt-4 rounded-xl border border-border bg-background px-3 py-3 text-foreground">
                  <MathRenderer mode="display" content={card.displayFormula} />
                </div>
              </div>

              <p className="mt-3 truncate font-mono text-[11px] text-muted">
                {card.rawLatex}
              </p>
            </article>
          ))}
        </div>
      </section>

      {/* Interactive Playground */}
      <MathPlayground />
    </div>
  );
}
