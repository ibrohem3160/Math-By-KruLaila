"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  FileImage,
  Loader2,
  LogOut,
  RefreshCw,
  Save,
  ShieldAlert,
  Sparkles,
  X,
  ZoomIn,
} from "lucide-react";
import { MathRenderer } from "@/components/MathRenderer";
import { AdminSubNav } from "./AdminSubNav";

interface GradingItem {
  answer_id: string;
  attempt_id: string;
  attempt_no: number;
  attempt_status: string;
  attempt_total_score: number;
  paper_code: string | null;
  student_code: string;
  student_name: string;
  classroom_id: string;
  classroom_label: string;
  term_label: string;
  exam_id: string;
  exam_title: string;
  exam_type: "pre" | "post";
  max_points: number;
  rendered_prompt: string;
  rendered_vars: Record<string, number>;
  rendered_rubric: string | null;
  rendered_explanation: string | null;
  photo_storage_path: string | null;
  photo_signed_url: string | null;
  ai_draft_score: number | null;
  ai_draft_feedback: string | null;
  final_score: number | null;
  is_graded: boolean;
  updated_at: string;
}

interface DraftInputState {
  score: string;
  feedback: string;
  paperCodeMatched?: boolean;
}

export function AdminGradingManager({
  adminEmail,
  adminName,
}: {
  adminEmail: string;
  adminName: string | null;
}) {
  const router = useRouter();

  const [items, setItems] = useState<GradingItem[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [statusFilter, setStatusFilter] = useState<"all" | "pending" | "graded">(
    "all"
  );
  const [drafts, setDrafts] = useState<Record<string, DraftInputState>>({});
  const [zoomedUrl, setZoomedUrl] = useState<{
    url: string;
    title: string;
  } | null>(null);

  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const showNotice = useCallback((type: "success" | "error", text: string) => {
    setNotice({ type, text });
  }, []);

  const hydrateDrafts = useCallback((list: GradingItem[]) => {
    setDrafts((prev) => {
      const next = { ...prev };
      for (const item of list) {
        if (!next[item.answer_id]) {
          next[item.answer_id] = {
            score:
              item.final_score !== null
                ? String(item.final_score)
                : item.ai_draft_score !== null
                  ? String(item.ai_draft_score)
                  : "",
            feedback: item.ai_draft_feedback ?? "",
          };
        }
      }
      return next;
    });
  }, []);

  const loadItems = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/grading", { cache: "no-store" });
      const data = (await res.json()) as {
        items?: GradingItem[];
        error?: string;
      };
      if (!res.ok) {
        showNotice("error", data.error ?? "โหลดรายการตรวจวิธีทำไม่สำเร็จ");
        return;
      }
      const list = data.items ?? [];
      setItems(list);
      hydrateDrafts(list);
    } catch {
      showNotice("error", "ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้");
    } finally {
      setLoaded(true);
    }
  }, [hydrateDrafts, showNotice]);

  useEffect(() => {
    let active = true;
    fetch("/api/admin/grading", { cache: "no-store" })
      .then((res) => res.json().then((data) => ({ ok: res.ok, data })))
      .then(({ ok, data }) => {
        if (!active) return;
        const payload = data as { items?: GradingItem[]; error?: string };
        if (!ok) {
          showNotice("error", payload.error ?? "โหลดรายการตรวจวิธีทำไม่สำเร็จ");
          return;
        }
        const list = payload.items ?? [];
        setItems(list);
        hydrateDrafts(list);
      })
      .catch(() => {
        if (active) showNotice("error", "ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้");
      })
      .finally(() => {
        if (active) setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, [hydrateDrafts, showNotice]);

  const filteredItems = useMemo(() => {
    if (statusFilter === "pending") return items.filter((i) => !i.is_graded);
    if (statusFilter === "graded") return items.filter((i) => i.is_graded);
    return items;
  }, [items, statusFilter]);

  const counts = useMemo(() => {
    const pending = items.filter((i) => !i.is_graded).length;
    return { total: items.length, pending, graded: items.length - pending };
  }, [items]);

  async function handleRunGeminiDraft(item: GradingItem) {
    setBusyId(`ai-${item.answer_id}`);
    setNotice(null);

    try {
      const res = await fetch("/api/grade-draft", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answer_id: item.answer_id }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        paper_code_matched?: boolean;
        suggested_score?: number;
        feedback_thai?: string;
        ai_draft_score?: number;
        ai_draft_feedback?: string;
        error?: string;
      };

      if (!res.ok || !data.ok) {
        showNotice("error", data.error ?? "เรียกใช้ Gemini AI ไม่สำเร็จ");
        return;
      }

      setItems((prev) =>
        prev.map((row) =>
          row.answer_id === item.answer_id
            ? {
                ...row,
                ai_draft_score: data.ai_draft_score ?? row.ai_draft_score,
                ai_draft_feedback:
                  data.ai_draft_feedback ?? row.ai_draft_feedback,
              }
            : row
        )
      );

      setDrafts((prev) => ({
        ...prev,
        [item.answer_id]: {
          score: String(data.suggested_score ?? 0),
          feedback: data.ai_draft_feedback ?? data.feedback_thai ?? "",
          paperCodeMatched: data.paper_code_matched,
        },
      }));

      showNotice(
        data.paper_code_matched ? "success" : "error",
        data.paper_code_matched
          ? `Gemini ตรวจร่างให้ ${item.student_name} เสร็จแล้ว (โค้ดกระดาษตรงกัน, แนะนำ ${data.suggested_score}/${item.max_points} คะแนน)`
          : `Gemini ตรวจร่างให้ ${item.student_name} แล้ว แต่แจ้งเตือน: ไม่พบหรือไม่ตรงกับโค้ด ${item.paper_code ?? "-"} กรุณาตรวจสอบภาพด้วยตนเอง`
      );
    } finally {
      setBusyId(null);
    }
  }

  async function handleConfirmFinalScore(item: GradingItem) {
    const draft = drafts[item.answer_id];
    const scoreValue = Number(draft?.score);
    if (!Number.isFinite(scoreValue) || scoreValue < 0) {
      showNotice("error", "กรุณากรอกคะแนนเป็นตัวเลขที่ถูกต้อง");
      return;
    }

    setBusyId(`save-${item.answer_id}`);
    setNotice(null);

    try {
      const res = await fetch("/api/admin/grading", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          answer_id: item.answer_id,
          final_score: scoreValue,
          feedback: draft?.feedback ?? "",
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        final_score?: number;
        attempt_total_score?: number;
        attempt_status?: string;
        error?: string;
      };

      if (!res.ok || !data.ok) {
        showNotice("error", data.error ?? "บันทึกคะแนนไม่สำเร็จ");
        return;
      }

      setItems((prev) =>
        prev.map((row) =>
          row.answer_id === item.answer_id
            ? {
                ...row,
                final_score: data.final_score ?? scoreValue,
                is_graded: true,
                ai_draft_feedback: draft?.feedback ?? row.ai_draft_feedback,
                attempt_total_score:
                  data.attempt_total_score ?? row.attempt_total_score,
                attempt_status: data.attempt_status ?? row.attempt_status,
              }
            : row.attempt_id === item.attempt_id
              ? {
                  ...row,
                  attempt_total_score:
                    data.attempt_total_score ?? row.attempt_total_score,
                  attempt_status: data.attempt_status ?? row.attempt_status,
                }
              : row
        )
      );

      showNotice(
        "success",
        `ยืนยันคะแนน ${data.final_score}/${item.max_points} ให้ ${item.student_name} เรียบร้อย (คะแนนรวมรอบสอบอัปเดตเป็น ${data.attempt_total_score})`
      );
    } finally {
      setBusyId(null);
    }
  }

  async function handleAdminLogout() {
    setBusyId("logout");
    try {
      await fetch("/api/auth/admin/logout", { method: "POST" });
    } finally {
      router.replace("/admin/login");
      router.refresh();
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6 sm:py-10">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-surface p-5 shadow-xs sm:p-6">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-3 py-1 text-xs font-semibold text-accent">
            AI Draft Grading Center • Sprint 4
          </span>
          <h1 className="mt-2 font-heading text-2xl font-bold text-foreground sm:text-3xl">
            ศูนย์ตรวจข้อสอบแสดงวิธีทำด้วย Gemini AI
          </h1>
          <p className="mt-1 text-sm text-muted">
            เข้าสู่ระบบโดย {adminName ? `${adminName} (${adminEmail})` : adminEmail}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void loadItems()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-4 py-2.5 text-sm font-medium text-foreground hover:bg-surface-muted cursor-pointer"
          >
            <RefreshCw className="h-4 w-4" />
            รีเฟรชรายการ
          </button>
          <button
            type="button"
            onClick={handleAdminLogout}
            disabled={busyId === "logout"}
            className="inline-flex items-center gap-2 rounded-xl border border-border bg-background px-4 py-2.5 text-sm font-semibold text-foreground hover:bg-surface-muted cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
            ออกจากระบบครู
          </button>
        </div>
      </div>

      <AdminSubNav />

      {notice ? (
        <div
          role="status"
          className={`flex items-start gap-2.5 rounded-xl border p-4 text-sm ${
            notice.type === "success"
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300"
              : "border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-300"
          }`}
        >
          {notice.type === "success" ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          ) : (
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          )}
          <span>{notice.text}</span>
        </div>
      ) : null}

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-surface p-4 shadow-xs">
        <div className="flex flex-wrap gap-2">
          {(
            [
              { key: "all", label: `ทั้งหมด (${counts.total})` },
              { key: "pending", label: `รอตรวจ (${counts.pending})` },
              { key: "graded", label: `ตรวจแล้ว (${counts.graded})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setStatusFilter(tab.key)}
              className={`rounded-xl px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                statusFilter === tab.key
                  ? "bg-accent text-white"
                  : "bg-surface-muted text-muted hover:text-foreground"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <p className="text-xs text-muted">
          กดปุ่ม &quot;ให้ Gemini ช่วยตรวจร่างเบื้องต้น&quot; เพื่อเช็กโค้ดมุมกระดาษและร่างคะแนน จากนั้นครูกดยืนยันคะแนนสุดท้าย
        </p>
      </div>

      {/* Grading Cards */}
      {!loaded ? (
        <div className="rounded-2xl border border-border bg-surface p-10 text-center text-sm text-muted">
          <Loader2 className="mx-auto mb-2 h-6 w-6 animate-spin text-accent" />
          กำลังโหลดรายการข้อสอบแสดงวิธีทำ...
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-surface p-10 text-center">
          <FileImage className="mx-auto h-10 w-10 text-muted" />
          <p className="mt-3 font-heading text-base font-semibold text-foreground">
            ไม่พบข้อสอบแสดงวิธีทำในหมวดนี้
          </p>
          <p className="mt-1 text-xs text-muted">
            เมื่อนักเรียนส่งข้อสอบประเภทอัปโหลดรูปสมุดวิธีทำ รายการจะแสดงที่นี่ทันที
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {filteredItems.map((item) => {
            const draft = drafts[item.answer_id] ?? { score: "", feedback: "" };
            const isAiBusy = busyId === `ai-${item.answer_id}`;
            const isSaveBusy = busyId === `save-${item.answer_id}`;
            const feedbackHasWarning = item.ai_draft_feedback?.includes(
              "แจ้งเตือน: ไม่พบ/ไม่ตรงโค้ด"
            );

            return (
              <article
                key={item.answer_id}
                className="overflow-hidden rounded-2xl border border-border bg-surface shadow-xs"
              >
                {/* Card Header */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-surface-muted/50 px-5 py-3.5">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="rounded-md bg-accent px-2 py-0.5 font-bold text-white">
                        {item.classroom_label}
                      </span>
                      <span className="rounded-md bg-surface px-2 py-0.5 font-mono font-bold text-foreground border border-border">
                        โค้ดคาดหวัง: {item.paper_code || "-"}
                      </span>
                      <span className="text-muted">
                        เทอม {item.term_label} • รอบที่ {item.attempt_no}
                      </span>
                    </div>
                    <h2 className="mt-1.5 font-heading text-base font-bold text-foreground">
                      {item.student_code} {item.student_name}{" "}
                      <span className="font-normal text-muted">
                        • {item.exam_title}
                      </span>
                    </h2>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-lg bg-background px-2.5 py-1 text-xs font-mono text-muted border border-border">
                      คะแนนรวมรอบสอบ:{" "}
                      <strong className="text-foreground">
                        {item.attempt_total_score}
                      </strong>
                    </span>
                    {item.is_graded ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        ตรวจแล้ว ({item.final_score}/{item.max_points})
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-3 py-1 text-xs font-semibold text-amber-800 dark:text-amber-300">
                        รอครูยืนยันคะแนน
                      </span>
                    )}
                  </div>
                </div>

                {/* Split View: Photo Left | Question + Rubric + AI Draft + Confirm Right */}
                <div className="grid gap-6 p-5 lg:grid-cols-12">
                  {/* Photo Viewer */}
                  <div className="lg:col-span-5 space-y-2">
                    {item.photo_signed_url ? (
                      <div className="group relative overflow-hidden rounded-xl border border-border bg-background p-2">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={item.photo_signed_url}
                          alt={`วิธีทำของ ${item.student_name}`}
                          onClick={() =>
                            setZoomedUrl({
                              url: item.photo_signed_url!,
                              title: `${item.student_code} ${item.student_name} (${item.paper_code || "-"})`,
                            })
                          }
                          className="mx-auto max-h-96 w-full cursor-zoom-in rounded-lg object-contain"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setZoomedUrl({
                              url: item.photo_signed_url!,
                              title: `${item.student_code} ${item.student_name} (${item.paper_code || "-"})`,
                            })
                          }
                          className="absolute right-3 bottom-3 inline-flex items-center gap-1 rounded-lg bg-slate-900/80 px-2.5 py-1.5 text-xs font-medium text-white backdrop-blur-xs hover:bg-slate-900 cursor-pointer"
                        >
                          <ZoomIn className="h-3.5 w-3.5" />
                          ขยายภาพชัดๆ
                        </button>
                      </div>
                    ) : (
                      <div className="flex h-64 flex-col items-center justify-center rounded-xl border border-dashed border-border bg-background p-4 text-center text-xs text-muted">
                        <FileImage className="mb-2 h-8 w-8" />
                        <p className="font-semibold text-foreground">
                          ไม่มีไฟล์รูปภาพวิธีทำ
                        </p>
                        <p className="mt-1">
                          นักเรียนอาจยังไม่ได้อัปโหลด หรือคุณครูล้างไฟล์รูปหลังปิดเทอมแล้ว
                          (คะแนนในฐานข้อมูลยังคงอยู่ครบ)
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Question + Answer Key + Grading Controls */}
                  <div className="lg:col-span-7 space-y-4">
                    <div className="rounded-xl border border-border bg-background p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-accent">
                          โจทย์ที่นักเรียนคนนี้ได้รับ (หลังสุ่มตัวเลขแล้ว)
                        </span>
                        <span className="text-muted">
                          คะแนนเต็ม {item.max_points} คะแนน
                        </span>
                      </div>
                      <div className="mt-2 text-sm text-foreground">
                        <MathRenderer content={item.rendered_prompt} />
                      </div>
                      {Object.keys(item.rendered_vars).length > 0 ? (
                        <p className="mt-2 font-mono text-[11px] text-muted">
                          ตัวแปรสุ่ม:{" "}
                          {Object.entries(item.rendered_vars)
                            .map(([k, v]) => `${k}=${v}`)
                            .join(", ")}
                        </p>
                      ) : null}
                    </div>

                    {item.rendered_rubric || item.rendered_explanation ? (
                      <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/5 p-3.5 text-xs">
                        <p className="font-semibold text-emerald-700 dark:text-emerald-300">
                          เฉลย / เกณฑ์รูบริกอ้างอิง
                        </p>
                        {item.rendered_rubric ? (
                          <div className="mt-1 text-foreground">
                            <MathRenderer content={item.rendered_rubric} />
                          </div>
                        ) : null}
                        {item.rendered_explanation ? (
                          <div className="mt-1.5 text-muted">
                            <MathRenderer content={item.rendered_explanation} />
                          </div>
                        ) : null}
                      </div>
                    ) : null}

                    {/* Gemini AI Button + Draft Badge */}
                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        disabled={!item.photo_signed_url || isAiBusy}
                        onClick={() => void handleRunGeminiDraft(item)}
                        className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                      >
                        {isAiBusy ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Sparkles className="h-4 w-4" />
                        )}
                        ให้ Gemini ช่วยตรวจร่างเบื้องต้น
                      </button>

                      {draft.paperCodeMatched === true ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          โค้ดกระดาษตรงกัน ({item.paper_code})
                        </span>
                      ) : draft.paperCodeMatched === false ||
                        feedbackHasWarning ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-red-500/15 px-3 py-1 text-xs font-semibold text-red-700 dark:text-red-300">
                          <ShieldAlert className="h-3.5 w-3.5" />
                          เตือน: โค้ดกระดาษไม่ตรงหรือหาไม่พบ
                        </span>
                      ) : null}
                    </div>

                    {/* Teacher Edit & Confirm Final Score */}
                    <div className="grid gap-3 rounded-xl border border-border bg-background p-4 sm:grid-cols-12">
                      <div className="sm:col-span-3">
                        <label className="mb-1 block text-xs font-semibold text-foreground">
                          คะแนนสุทธิ (เต็ม {item.max_points})
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={item.max_points}
                          step={0.5}
                          value={draft.score}
                          onChange={(e) =>
                            setDrafts((prev) => ({
                              ...prev,
                              [item.answer_id]: {
                                ...draft,
                                score: e.target.value,
                              },
                            }))
                          }
                          placeholder="0"
                          className="w-full rounded-xl border border-border bg-surface px-3 py-2 font-mono text-base font-bold text-foreground focus:border-accent focus:outline-none"
                        />
                        {item.ai_draft_score !== null ? (
                          <p className="mt-1 text-[11px] text-muted">
                            AI แนะนำ: {item.ai_draft_score}
                          </p>
                        ) : null}
                      </div>

                      <div className="sm:col-span-9">
                        <label className="mb-1 block text-xs font-semibold text-foreground">
                          คอมเมนต์ถึงนักเรียน (แก้ไขได้ก่อนยืนยัน)
                        </label>
                        <textarea
                          rows={3}
                          value={draft.feedback}
                          onChange={(e) =>
                            setDrafts((prev) => ({
                              ...prev,
                              [item.answer_id]: {
                                ...draft,
                                feedback: e.target.value,
                              },
                            }))
                          }
                          placeholder="คอมเมนต์หรือร่างคำแนะนำจาก Gemini AI..."
                          className="w-full rounded-xl border border-border bg-surface p-2.5 text-sm text-foreground focus:border-accent focus:outline-none"
                        />
                      </div>

                      <div className="flex justify-end sm:col-span-12">
                        <button
                          type="button"
                          disabled={isSaveBusy || draft.score === ""}
                          onClick={() => void handleConfirmFinalScore(item)}
                          className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                        >
                          {isSaveBusy ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Save className="h-4 w-4" />
                          )}
                          ยืนยันและบันทึกคะแนน (final_score)
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Lightbox Modal for Zooming Photo */}
      {zoomedUrl ? (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setZoomedUrl(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/90 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-h-[92vh] w-full max-w-4xl overflow-auto rounded-2xl border border-border bg-surface p-4 shadow-2xl"
          >
            <div className="mb-3 flex items-center justify-between gap-2">
              <p className="font-heading text-sm font-bold text-foreground">
                {zoomedUrl.title}
              </p>
              <button
                type="button"
                onClick={() => setZoomedUrl(null)}
                className="inline-flex items-center gap-1 rounded-lg bg-surface-muted px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-border cursor-pointer"
              >
                <X className="h-4 w-4" />
                ปิดภาพ
              </button>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={zoomedUrl.url}
              alt={zoomedUrl.title}
              className="mx-auto w-full rounded-xl object-contain"
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}
