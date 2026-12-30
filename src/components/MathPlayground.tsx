"use client";

import { useState } from "react";
import { RotateCcw, Sparkles } from "lucide-react";
import { MathRenderer } from "./MathRenderer";

const PRESETS = [
  {
    label: "สูตรกำลังสอง (Quadratic)",
    value:
      "คำตอบของสมการกำลังสอง $ax^2 + bx + c = 0$ เมื่อ $a \\neq 0$ หาได้จากสูตร:\n$$x = \\frac{-b \\pm \\sqrt{b^2-4ac}}{2a}$$",
  },
  {
    label: "แยกตัวประกอบ ม.2",
    value:
      "จงแยกตัวประกอบของพหุนามดีกรีสอง $x^2 - 5x + 6$:\n$$x^2 - 5x + 6 = (x - 2)(x - 3)$$\nดังนั้นรากของสมการคือ $x = 2$ หรือ $x = 3$",
  },
  {
    label: "ส่วนเบี่ยงเบนมาตรฐาน ม.6",
    value:
      "สูตรส่วนเบี่ยงเบนมาตรฐานของกลุ่มตัวอย่าง ($s$) เมื่อค่าเฉลี่ยเลขคณิตคือ $\\bar{x}$:\n$$s = \\sqrt{\\frac{\\sum_{i=1}^{n}(x_i - \\bar{x})^2}{n - 1}}$$",
  },
  {
    label: "การแจกแจงทวินาม ม.6",
    value:
      "ถ้าตัวแปรสุ่ม $X \\sim B(n, p)$ ความน่าจะเป็นที่เกิดความสำเร็จ $k$ ครั้งคือ:\n$$P(X = k) = \\binom{n}{k} p^k (1-p)^{n-k}$$",
  },
];

export function MathPlayground() {
  const [input, setInput] = useState(PRESETS[0].value);

  return (
    <section className="rounded-2xl border border-border bg-surface p-6 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 font-heading text-lg font-semibold text-foreground">
            <Sparkles className="h-5 w-5 text-accent" aria-hidden="true" />
            สนามทดสอบพิมพ์สมการสด (Live KaTeX Playground)
          </h2>
          <p className="mt-1 text-sm text-muted">
            พิมพ์ข้อความภาษาไทยผสมสมการ inline ด้วย{" "}
            <code className="rounded bg-surface-muted px-1.5 py-0.5 text-xs font-mono text-foreground">
              $...$
            </code>{" "}
            และสมการ display ด้วย{" "}
            <code className="rounded bg-surface-muted px-1.5 py-0.5 text-xs font-mono text-foreground">
              $$...$$
            </code>
          </p>
        </div>

        <button
          type="button"
          onClick={() => setInput(PRESETS[0].value)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface-muted px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-border/60 cursor-pointer"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          รีเซ็ตตัวอย่าง
        </button>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        {PRESETS.map((preset) => (
          <button
            key={preset.label}
            type="button"
            onClick={() => setInput(preset.value)}
            className="rounded-full border border-border bg-surface-muted px-3 py-1 text-xs font-medium text-foreground transition-colors hover:border-accent hover:text-accent cursor-pointer"
          >
            {preset.label}
          </button>
        ))}
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        <div className="flex flex-col">
          <label
            htmlFor="latex-input"
            className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted"
          >
            ข้อความต้นฉบับ (Text + LaTeX)
          </label>
          <textarea
            id="latex-input"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            rows={6}
            spellCheck={false}
            className="w-full flex-1 resize-y rounded-xl border border-border bg-background p-4 font-mono text-sm text-foreground focus:border-accent focus:outline-none"
            placeholder="พิมพ์โจทย์และสมการ เช่น $$x = \frac{-b \pm \sqrt{b^2-4ac}}{2a}$$"
          />
        </div>

        <div className="flex flex-col">
          <span className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">
            ผลลัพธ์การเรนเดอร์ (KaTeX Output)
          </span>
          <div className="flex-1 rounded-xl border border-border bg-background p-5 text-base text-foreground">
            <MathRenderer content={input} />
          </div>
        </div>
      </div>
    </section>
  );
}
