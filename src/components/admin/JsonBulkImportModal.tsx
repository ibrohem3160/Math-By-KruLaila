"use client";

import { useMemo, useState, type ChangeEvent } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  FileJson,
  Loader2,
  Sparkles,
  Upload,
  X,
} from "lucide-react";
import { MathRenderer } from "@/components/MathRenderer";
import {
  DIFFICULTY_META,
  normalizeDifficultyLevel,
  SAMPLE_BULK_IMPORT_JSON,
  parseContentByLevel,
  parseLevelMix,
} from "@/lib/difficulty";

interface JsonBulkImportModalProps {
  open: boolean;
  onClose: () => void;
  contextLabel: string;
  targetLessonId?: string | null;
  targetExamId?: string | null;
  targetSubjectId?: string | null;
  onImported: (summaryText: string, result: Record<string, unknown>) => Promise<void> | void;
}

interface PreviewSummary {
  valid: boolean;
  error?: string;
  isQuestionsOnly: boolean;
  title: string;
  chapterNo?: number;
  subjectCode?: string;
  levels: Array<{ key: "level_1" | "level_2" | "level_3"; label: string; summary: string; examplesCount: number }>;
  checkpointsCount: number;
  examsCount: number;
  questionsTotal: number;
  byLevel: { 1: number; 2: number; 3: number };
  byType: Record<string, number>;
  samplePrompt?: string;
  mixSummary?: string;
}

function buildPreview(rawText: string, hasTargetExamId: boolean): PreviewSummary | null {
  const trimmed = rawText.trim();
  if (!trimmed) return null;

  let parsed: Record<string, unknown>;
  try {
    const obj = JSON.parse(trimmed);
    if (!obj || typeof obj !== "object" || Array.isArray(obj)) {
      return {
        valid: false,
        error: "JSON ระดับบนสุดต้องเป็น Object { ... }",
        isQuestionsOnly: false,
        title: "",
        levels: [],
        checkpointsCount: 0,
        examsCount: 0,
        questionsTotal: 0,
        byLevel: { 1: 0, 2: 0, 3: 0 },
        byType: {},
      };
    }
    parsed = obj as Record<string, unknown>;
  } catch {
    return {
      valid: false,
      error: "รูปแบบ JSON ไม่ถูกต้อง กรุณาตรวจสอบเครื่องหมายปีกกา/ลูกน้ำ/เครื่องหมายคำพูด",
      isQuestionsOnly: false,
      title: "",
      levels: [],
      checkpointsCount: 0,
      examsCount: 0,
      questionsTotal: 0,
      byLevel: { 1: 0, 2: 0, 3: 0 },
      byType: {},
    };
  }

  const levelsObj = parseContentByLevel(parsed.content_by_level_json);
  const levels: PreviewSummary["levels"] = [];
  for (const key of ["level_1", "level_2", "level_3"] as const) {
    const item = levelsObj[key];
    if (item) {
      levels.push({
        key,
        label:
          key === "level_1"
            ? DIFFICULTY_META[1].shortLabel
            : key === "level_2"
              ? DIFFICULTY_META[2].shortLabel
              : DIFFICULTY_META[3].shortLabel,
        summary: item.summary_latex,
        examplesCount: item.examples.length,
      });
    }
  }

  const checkpointsCount = Array.isArray(parsed.checkpoints_json)
    ? parsed.checkpoints_json.length
    : 0;

  const isQuestionsOnly =
    hasTargetExamId &&
    Array.isArray(parsed.questions) &&
    !parsed.content_by_level_json &&
    !parsed.exams;

  const byLevel = { 1: 0, 2: 0, 3: 0 };
  const byType: Record<string, number> = {};
  let questionsTotal = 0;
  let examsCount = 0;
  let samplePrompt: string | undefined;
  let mixSummary: string | undefined;

  const countQuestion = (qRaw: unknown) => {
    if (!qRaw || typeof qRaw !== "object") return;
    const q = qRaw as Record<string, unknown>;
    if (typeof q.prompt_latex !== "string" || !q.prompt_latex.trim()) return;
    questionsTotal += 1;
    const lvl = normalizeDifficultyLevel(q.difficulty_level);
    byLevel[lvl] += 1;
    const qt = typeof q.q_type === "string" ? q.q_type : "mc";
    byType[qt] = (byType[qt] ?? 0) + 1;
    if (!samplePrompt) samplePrompt = q.prompt_latex.trim();
  };

  if (Array.isArray(parsed.exams)) {
    examsCount = parsed.exams.length;
    for (const exRaw of parsed.exams) {
      if (!exRaw || typeof exRaw !== "object") continue;
      const ex = exRaw as Record<string, unknown>;
      const mix = parseLevelMix(ex.level_mix_json);
      if (mix && !mixSummary) {
        mixSummary = `L1: ${mix.level_1}, L2: ${mix.level_2}, L3: ${mix.level_3}`;
      }
      if (Array.isArray(ex.questions)) {
        ex.questions.forEach(countQuestion);
      }
    }
  }

  if (Array.isArray(parsed.questions)) {
    if (!isQuestionsOnly && examsCount === 0) examsCount = 1;
    parsed.questions.forEach(countQuestion);
  }

  return {
    valid: true,
    isQuestionsOnly,
    title: typeof parsed.title === "string" ? parsed.title.trim() : "",
    chapterNo: Number.isInteger(Number(parsed.chapter_no))
      ? Number(parsed.chapter_no)
      : undefined,
    subjectCode:
      typeof parsed.subject_code === "string" ? parsed.subject_code.trim() : undefined,
    levels,
    checkpointsCount,
    examsCount,
    questionsTotal,
    byLevel,
    byType,
    samplePrompt,
    mixSummary,
  };
}

export function JsonBulkImportModal({
  open,
  onClose,
  contextLabel,
  targetLessonId,
  targetExamId,
  targetSubjectId,
  onImported,
}: JsonBulkImportModalProps) {
  const [rawJson, setRawJson] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const preview = useMemo(
    () => buildPreview(rawJson, Boolean(targetExamId)),
    [rawJson, targetExamId]
  );

  if (!open) return null;

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      setRawJson(text);
      setErrorMsg(null);
    } catch {
      setErrorMsg("อ่านไฟล์ JSON ไม่สำเร็จ");
    }
    event.target.value = "";
  }

  async function handleConfirmImport() {
    if (!preview?.valid) {
      setErrorMsg("กรุณาวาง JSON ที่ถูกต้องก่อนยืนยันนำเข้า");
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    try {
      const parsed = JSON.parse(rawJson) as Record<string, unknown>;
      const payload: Record<string, unknown> = { ...parsed };

      if (preview.isQuestionsOnly && targetExamId) {
        payload.exam_id = targetExamId;
      } else {
        if (targetLessonId && !payload.lesson_id) {
          payload.lesson_id = targetLessonId;
        }
        if (targetSubjectId && !payload.subject_id) {
          payload.subject_id = targetSubjectId;
        }
      }

      const res = await fetch("/api/admin/import-json", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as Record<string, unknown>;
      if (!res.ok) {
        setErrorMsg(
          typeof data.error === "string" ? data.error : "นำเข้า JSON ไม่สำเร็จ"
        );
        return;
      }

      const summaryText =
        data.mode === "questions_only"
          ? `นำเข้าข้อคำถามสำเร็จ ${String(data.questions_created ?? 0)} ข้อ`
          : `นำเข้าสำเร็จ: บทเรียน "${String(data.lesson_title ?? "")}" • สรุป ${String(data.updated_levels ?? 0)} เลเวล • Checkpoint ${String(data.checkpoints_count ?? 0)} จุด • ชุดข้อสอบ ${String(data.exams_created ?? 0)} ชุด • คำถาม ${String(data.questions_created ?? 0)} ข้อ`;

      await onImported(summaryText, data);
      setRawJson("");
      onClose();
    } catch {
      setErrorMsg("เกิดข้อผิดพลาดในการเชื่อมต่อเพื่อบันทึกข้อมูล");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Import บทเรียนและข้อสอบจาก JSON"
    >
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
          <div>
            <h2 className="flex items-center gap-2 font-heading text-lg font-bold text-foreground">
              <FileJson className="h-5 w-5 text-accent" />
              Import บทเรียน &amp; ข้อสอบจาก JSON
            </h2>
            <p className="mt-0.5 text-xs text-muted">{contextLabel}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-muted hover:bg-surface-muted hover:text-foreground cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold text-foreground hover:bg-surface-muted cursor-pointer">
              <Upload className="h-3.5 w-3.5 text-accent" />
              อัปโหลดไฟล์ .json
              <input
                type="file"
                accept=".json,application/json"
                onChange={handleFileChange}
                className="sr-only"
              />
            </label>

            <button
              type="button"
              onClick={() => {
                setRawJson(JSON.stringify(SAMPLE_BULK_IMPORT_JSON, null, 2));
                setErrorMsg(null);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface-muted px-3 py-2 text-xs font-semibold text-foreground hover:border-accent hover:text-accent cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5 text-accent" />
              โหลดตัวอย่าง JSON ครบ 3 เลเวล
            </button>
          </div>

          <textarea
            value={rawJson}
            onChange={(e) => {
              setRawJson(e.target.value);
              setErrorMsg(null);
            }}
            rows={10}
            spellCheck={false}
            placeholder="วาง JSON ที่เจนมาจาก Gemini Pro ที่นี่..."
            className="w-full rounded-xl border border-border bg-background p-3 font-mono text-xs text-foreground focus:border-accent focus:outline-none"
          />

          {errorMsg ? (
            <div className="flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-700 dark:text-rose-200">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          ) : null}

          {/* Live Preview */}
          {preview ? (
            preview.valid ? (
              <div className="space-y-3 rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-4">
                <div className="flex items-center gap-2 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 className="h-4 w-4" />
                  ตรวจสอบ JSON ผ่าน — Preview ก่อนบันทึกจริง
                </div>

                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4 text-xs">
                  <div className="rounded-lg border border-border bg-surface p-2.5">
                    <div className="text-muted">โหมดนำเข้า</div>
                    <div className="mt-0.5 font-bold text-foreground">
                      {preview.isQuestionsOnly
                        ? "เพิ่มข้อสอบเข้าชุดที่เลือก"
                        : "บทเรียน + ข้อสอบทั้งชุด"}
                    </div>
                  </div>
                  <div className="rounded-lg border border-border bg-surface p-2.5">
                    <div className="text-muted">เนื้อหา 3 เลเวล</div>
                    <div className="mt-0.5 font-bold text-foreground">
                      {preview.levels.length} / 3 ระดับ
                    </div>
                  </div>
                  <div className="rounded-lg border border-border bg-surface p-2.5">
                    <div className="text-muted">Video Checkpoints</div>
                    <div className="mt-0.5 font-bold text-foreground">
                      {preview.checkpointsCount} จุด
                    </div>
                  </div>
                  <div className="rounded-lg border border-border bg-surface p-2.5">
                    <div className="text-muted">ข้อสอบ &amp; คำถาม</div>
                    <div className="mt-0.5 font-bold text-foreground">
                      {preview.examsCount} ชุด • {preview.questionsTotal} ข้อ
                    </div>
                  </div>
                </div>

                {preview.title || preview.subjectCode ? (
                  <p className="text-xs text-foreground">
                    <span className="font-semibold">เป้าหมาย: </span>
                    {preview.subjectCode ? `[${preview.subjectCode}] ` : ""}
                    {preview.chapterNo ? `บทที่ ${preview.chapterNo} ` : ""}
                    {preview.title || "(ใช้บทเรียนที่เลือกอยู่)"}
                  </p>
                ) : null}

                {preview.questionsTotal > 0 ? (
                  <div className="flex flex-wrap items-center gap-2 text-[11px]">
                    <span className={`rounded-full border px-2 py-0.5 font-semibold ${DIFFICULTY_META[1].badgeClass}`}>
                      L1 ปูพื้นฐาน: {preview.byLevel[1]} ข้อ
                    </span>
                    <span className={`rounded-full border px-2 py-0.5 font-semibold ${DIFFICULTY_META[2].badgeClass}`}>
                      L2 มาตรฐาน: {preview.byLevel[2]} ข้อ
                    </span>
                    <span className={`rounded-full border px-2 py-0.5 font-semibold ${DIFFICULTY_META[3].badgeClass}`}>
                      L3 ท้าทาย: {preview.byLevel[3]} ข้อ
                    </span>
                    {preview.mixSummary ? (
                      <span className="rounded-full bg-surface-muted px-2 py-0.5 font-semibold text-foreground">
                        สัดส่วนสุ่ม: {preview.mixSummary}
                      </span>
                    ) : null}
                  </div>
                ) : null}

                {preview.levels.length > 0 ? (
                  <div className="grid gap-2 sm:grid-cols-3">
                    {preview.levels.map((lv) => (
                      <div
                        key={lv.key}
                        className="rounded-lg border border-border bg-surface p-2.5 text-[11px]"
                      >
                        <div className="font-bold text-accent">
                          {lv.label} ({lv.examplesCount} ตัวอย่าง)
                        </div>
                        <div className="mt-1 line-clamp-3 text-muted">
                          <MathRenderer content={lv.summary || "-"} />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : null}

                {preview.samplePrompt ? (
                  <div className="rounded-lg border border-border bg-surface p-2.5 text-xs">
                    <span className="font-semibold text-muted">ตัวอย่างโจทย์ข้อแรก: </span>
                    <MathRenderer content={preview.samplePrompt} />
                  </div>
                ) : null}
              </div>
            ) : (
              <div className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-200">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{preview.error}</span>
              </div>
            )
          ) : null}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 border-t border-border bg-surface-muted/40 px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-border bg-background px-4 py-2 text-xs font-semibold text-foreground hover:bg-surface-muted cursor-pointer"
          >
            ยกเลิก
          </button>
          <button
            type="button"
            disabled={!preview?.valid || submitting}
            onClick={handleConfirmImport}
            className="inline-flex items-center gap-1.5 rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-white hover:bg-accent-hover disabled:opacity-50 cursor-pointer"
          >
            {submitting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <CheckCircle2 className="h-3.5 w-3.5" />
            )}
            ยืนยันนำเข้าฐานข้อมูล
          </button>
        </div>
      </div>
    </div>
  );
}
