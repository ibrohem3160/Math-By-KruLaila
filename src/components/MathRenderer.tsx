import katex from "katex";
import { Fragment } from "react";

export type MathRenderMode = "auto" | "inline" | "display";

export interface MathRendererProps {
  /**
   * ข้อความที่มีสมการ LaTeX ปนอยู่ ($...$ สำหรับ inline และ $$...$$ สำหรับ display)
   * หรือสมการ LaTeX ล้วนเมื่อกำหนด mode เป็น "inline" หรือ "display"
   */
  content: string;
  /**
   * - "auto" (ค่าเริ่มต้น): แยกวิเคราะห์ข้อความผสมกับสมการ $...$ และ $$...$$ อัตโนมัติ
   * - "inline": เรนเดอร์ content เป็นสมการ inline ทั้งหมด
   * - "display": เรนเดอร์ content เป็นสมการ display (บล็อกกึ่งกลาง) ทั้งหมด
   */
  mode?: MathRenderMode;
  className?: string;
}

type Segment =
  | { type: "text"; value: string }
  | { type: "inline"; value: string }
  | { type: "display"; value: string };

function renderKatexHtml(expression: string, displayMode: boolean): string {
  try {
    return katex.renderToString(expression.trim(), {
      displayMode,
      throwOnError: false,
      strict: "ignore",
      trust: false,
      output: "htmlAndMathml",
    });
  } catch {
    return expression;
  }
}

/**
 * แยกข้อความธรรมดาออกจากสมการ Display ($$...$$) และ Inline ($...$)
 * รองรับการ escape เครื่องหมายดอลลาร์ด้วย \$
 */
function parseMathSegments(input: string): Segment[] {
  const segments: Segment[] = [];
  let textBuffer = "";
  let i = 0;

  const flushText = () => {
    if (textBuffer.length > 0) {
      segments.push({ type: "text", value: textBuffer });
      textBuffer = "";
    }
  };

  while (i < input.length) {
    // รองรับ \$ ให้แสดงเป็นเครื่องหมาย $ ปกติ
    if (input[i] === "\\" && input[i + 1] === "$") {
      textBuffer += "$";
      i += 2;
      continue;
    }

    // ตรวจจับ Display math: $$...$$
    if (input[i] === "$" && input[i + 1] === "$") {
      const endIndex = input.indexOf("$$", i + 2);
      if (endIndex !== -1) {
        const expr = input.slice(i + 2, endIndex);
        if (expr.trim().length > 0) {
          flushText();
          segments.push({ type: "display", value: expr });
          i = endIndex + 2;
          continue;
        }
      }
      textBuffer += "$$";
      i += 2;
      continue;
    }

    // ตรวจจับ Inline math: $...$
    if (input[i] === "$") {
      let endIndex = i + 1;
      let found = false;

      while (endIndex < input.length) {
        if (input[endIndex] === "\\" && input[endIndex + 1] === "$") {
          endIndex += 2;
          continue;
        }
        if (input[endIndex] === "$") {
          found = true;
          break;
        }
        if (input[endIndex] === "\n") {
          break;
        }
        endIndex += 1;
      }

      if (found) {
        const expr = input.slice(i + 1, endIndex);
        if (expr.trim().length > 0) {
          flushText();
          segments.push({ type: "inline", value: expr });
          i = endIndex + 1;
          continue;
        }
      }

      textBuffer += "$";
      i += 1;
      continue;
    }

    textBuffer += input[i];
    i += 1;
  }

  flushText();
  return segments;
}

export function MathRenderer({
  content,
  mode = "auto",
  className = "",
}: MathRendererProps) {
  if (mode === "display") {
    const html = renderKatexHtml(content, true);
    return (
      <div
        className={`math-display-block overflow-x-auto ${className}`.trim()}
        dangerouslySetInnerHTML={{ __html: html }}
      />
    );
  }

  if (mode === "inline") {
    const html = renderKatexHtml(content, false);
    return (
      <span
        className={`math-inline align-baseline ${className}`.trim()}
        dangerouslySetInnerHTML={{ __html: html }}
      />
    );
  }

  const segments = parseMathSegments(content);

  return (
    <div className={`math-content leading-relaxed ${className}`.trim()}>
      {segments.map((segment, index) => {
        if (segment.type === "text") {
          const lines = segment.value.split("\n");
          return (
            <Fragment key={index}>
              {lines.map((line, lineIndex) => (
                <Fragment key={lineIndex}>
                  {lineIndex > 0 ? <br /> : null}
                  {line}
                </Fragment>
              ))}
            </Fragment>
          );
        }

        if (segment.type === "display") {
          const html = renderKatexHtml(segment.value, true);
          return (
            <div
              key={index}
              className="my-2 overflow-x-auto"
              dangerouslySetInnerHTML={{ __html: html }}
            />
          );
        }

        const html = renderKatexHtml(segment.value, false);
        return (
          <span
            key={index}
            className="mx-0.5 inline-block align-baseline"
            dangerouslySetInnerHTML={{ __html: html }}
          />
        );
      })}
    </div>
  );
}
