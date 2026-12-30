"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import * as XLSX from "xlsx";
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Loader2,
  LogOut,
  TrendingUp,
} from "lucide-react";
import { AdminSubNav } from "./AdminSubNav";

interface ClassroomOption {
  id: string;
  grade_level: number;
  room_number: string;
  student_count: number;
}

interface ReportColumn {
  session_id: string;
  exam_id: string;
  exam_type: "pre" | "post";
  indicator_code: string;
  label: string;
  max_points: number;
  lesson_title: string;
  chapter_no: number;
}

interface Paphor5Row {
  no: number;
  student_id: string;
  student_code: string;
  full_name: string;
  scores: Record<string, number | null>;
  total_score: number;
  max_total_score: number;
}

interface VpaRow {
  no: number;
  student_code: string;
  full_name: string;
  pre_score: number | null;
  pre_max: number;
  pre_percent: number | null;
  post_score: number | null;
  post_max: number;
  post_percent: number | null;
  growth: number | null;
  growth_percent: number | null;
}

interface ReportPayload {
  meta: {
    classroom_id: string;
    classroom_label: string;
    term_label: string;
    student_count: number;
    subjects: Array<{ id: string; code: string; name: string }>;
  };
  paphor5: {
    columns: ReportColumn[];
    max_total: number;
    rows: Paphor5Row[];
  };
  vpa: {
    pre_max: number;
    post_max: number;
    rows: VpaRow[];
    summary: {
      pre_count: number;
      post_count: number;
      both_count: number;
      avg_pre: number;
      avg_pre_percent: number;
      avg_post: number;
      avg_post_percent: number;
      avg_growth: number;
      avg_growth_percent: number;
    };
  };
}

export function AdminReportsManager({
  adminEmail,
  adminName,
}: {
  adminEmail: string;
  adminName: string | null;
}) {
  const router = useRouter();

  const [classrooms, setClassrooms] = useState<ClassroomOption[]>([]);
  const [selectedClassroomId, setSelectedClassroomId] = useState("");
  const [selectedSubjectId, setSelectedSubjectId] = useState("");

  const [report, setReport] = useState<ReportPayload | null>(null);
  const [activeSheet, setActiveSheet] = useState<"paphor5" | "vpa">("paphor5");
  const [loadingReport, setLoadingReport] = useState(false);
  const [busyLogout, setBusyLogout] = useState(false);
  const [notice, setNotice] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const showNotice = useCallback((type: "success" | "error", text: string) => {
    setNotice({ type, text });
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/admin/classrooms", { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        const list = (data as { classrooms?: ClassroomOption[] }).classrooms ?? [];
        setClassrooms(list);
        if (list.length > 0) {
          setSelectedClassroomId(list[0].id);
        }
      })
      .catch(() => {
        if (active) showNotice("error", "โหลดรายการห้องเรียนไม่สำเร็จ");
      });
    return () => {
      active = false;
    };
  }, [showNotice]);

  useEffect(() => {
    if (!selectedClassroomId) return;
    let active = true;

    const params = new URLSearchParams({ classroom_id: selectedClassroomId });
    if (selectedSubjectId) params.set("subject_id", selectedSubjectId);

    fetch(`/api/admin/reports?${params.toString()}`, { cache: "no-store" })
      .then((res) => res.json().then((data) => ({ ok: res.ok, data })))
      .then(({ ok, data }) => {
        if (!active) return;
        if (!ok) {
          showNotice(
            "error",
            (data as { error?: string }).error ?? "โหลดข้อมูลรายงานไม่สำเร็จ"
          );
          return;
        }
        setReport(data as ReportPayload);
      })
      .catch(() => {
        if (active) showNotice("error", "ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้");
      })
      .finally(() => {
        if (active) setLoadingReport(false);
      });

    return () => {
      active = false;
    };
  }, [selectedClassroomId, selectedSubjectId, showNotice]);

  function handleExportExcel() {
    if (!report) return;

    const workbook = XLSX.utils.book_new();

    // ------------------------------------------------------------------------
    // Sheet 1: ปพ.5 (แยกคอลัมน์ตามรหัสตัวชี้วัด สพฐ. + คะแนนเต็ม + รวมคะแนนเก็บ)
    // ------------------------------------------------------------------------
    const s1Headers = [
      "เลขที่",
      "รหัสนักเรียน",
      "ชื่อ-สกุล",
      ...report.paphor5.columns.map(
        (col) => `${col.label} [เต็ม ${col.max_points}]`
      ),
      `รวมคะแนนเก็บ [เต็ม ${report.paphor5.max_total}]`,
    ];

    const s1MaxRow: Array<string | number> = [
      "",
      "",
      "คะแนนเต็ม",
      ...report.paphor5.columns.map((col) => col.max_points),
      report.paphor5.max_total,
    ];

    const s1DataRows = report.paphor5.rows.map((row) => [
      row.no,
      row.student_code,
      row.full_name,
      ...report.paphor5.columns.map((col) =>
        row.scores[col.session_id] !== null ? row.scores[col.session_id]! : "-"
      ),
      row.total_score,
    ]);

    const ws1 = XLSX.utils.aoa_to_sheet([
      [
        `รายงานคะแนนเก็บ ปพ.5 — ห้อง ${report.meta.classroom_label} (ภาคเรียนที่ ${report.meta.term_label})`,
      ],
      s1Headers,
      s1MaxRow,
      ...s1DataRows,
    ]);

    ws1["!cols"] = [
      { wch: 8 },
      { wch: 15 },
      { wch: 28 },
      ...report.paphor5.columns.map(() => ({ wch: 22 })),
      { wch: 20 },
    ];
    XLSX.utils.book_append_sheet(workbook, ws1, "ปพ.5");

    // ------------------------------------------------------------------------
    // Sheet 2: วPA เปรียบเทียบ (Pre-test vs Post-test + พัฒนาการ + ค่าเฉลี่ย/ร้อยละห้อง)
    // ------------------------------------------------------------------------
    const s2Headers = [
      "เลขที่",
      "รหัสนักเรียน",
      "ชื่อ-สกุล",
      `คะแนน Pre-test (เต็ม ${report.vpa.pre_max})`,
      "ร้อยละ Pre-test (%)",
      `คะแนน Post-test (เต็ม ${report.vpa.post_max})`,
      "ร้อยละ Post-test (%)",
      "คะแนนพัฒนาการ (Post - Pre)",
      "พัฒนาการร้อยละ (%)",
    ];

    const s2DataRows = report.vpa.rows.map((row) => [
      row.no,
      row.student_code,
      row.full_name,
      row.pre_score ?? "-",
      row.pre_percent ?? "-",
      row.post_score ?? "-",
      row.post_percent ?? "-",
      row.growth ?? "-",
      row.growth_percent ?? "-",
    ]);

    const sum = report.vpa.summary;
    const s2SummaryRow = [
      "",
      "",
      `ค่าเฉลี่ยของทั้งห้อง (Pre ${sum.pre_count} คน / Post ${sum.post_count} คน)`,
      sum.avg_pre,
      sum.avg_pre_percent,
      sum.avg_post,
      sum.avg_post_percent,
      sum.avg_growth,
      sum.avg_growth_percent,
    ];

    const ws2 = XLSX.utils.aoa_to_sheet([
      [
        `รายงานเปรียบเทียบผลสัมฤทธิ์ทางการเรียน (วPA) — ห้อง ${report.meta.classroom_label} (ภาคเรียนที่ ${report.meta.term_label})`,
      ],
      s2Headers,
      ...s2DataRows,
      s2SummaryRow,
    ]);

    ws2["!cols"] = [
      { wch: 8 },
      { wch: 15 },
      { wch: 30 },
      { wch: 22 },
      { wch: 18 },
      { wch: 22 },
      { wch: 18 },
      { wch: 24 },
      { wch: 18 },
    ];
    XLSX.utils.book_append_sheet(workbook, ws2, "วPA เปรียบเทียบ");

    const safeRoom = report.meta.classroom_label.replace(/[/.]/g, "-");
    const safeTerm = report.meta.term_label.replace(/[/.]/g, "-");
    const fileName = `รายงาน-ปพ5-วPA-${safeRoom}-เทอม-${safeTerm}.xlsx`;

    XLSX.writeFile(workbook, fileName);
    showNotice("success", `ดาวน์โหลดไฟล์ "${fileName}" สำเร็จ (ครบทั้ง 2 ชีตภาษาไทย)`);
  }

  async function handleAdminLogout() {
    setBusyLogout(true);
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
            Reports &amp; Export • Sprint 5
          </span>
          <h1 className="mt-2 font-heading text-2xl font-bold text-foreground sm:text-3xl">
            รายงานคะแนน ปพ.5 &amp; วPA (Export Excel 2 ชีต)
          </h1>
          <p className="mt-1 text-sm text-muted">
            เข้าสู่ระบบโดย {adminName ? `${adminName} (${adminEmail})` : adminEmail}
          </p>
        </div>

        <button
          type="button"
          onClick={handleAdminLogout}
          disabled={busyLogout}
          className="inline-flex items-center gap-2 rounded-xl border border-border bg-background px-4 py-2.5 text-sm font-semibold text-foreground hover:bg-surface-muted cursor-pointer"
        >
          <LogOut className="h-4 w-4" />
          ออกจากระบบครู
        </button>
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

      {/* Filter & Export Bar */}
      <section className="flex flex-wrap items-end justify-between gap-4 rounded-2xl border border-border bg-surface p-5 shadow-xs">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-muted">
              เลือกห้องเรียน
            </label>
            <select
              value={selectedClassroomId}
              onChange={(e) => {
                setLoadingReport(true);
                setSelectedClassroomId(e.target.value);
                setSelectedSubjectId("");
              }}
              className="w-48 rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground"
            >
              {classrooms.length === 0 ? (
                <option value="">ยังไม่มีห้องเรียน</option>
              ) : (
                classrooms.map((c) => (
                  <option key={c.id} value={c.id}>
                    ม.{c.grade_level}/{c.room_number} ({c.student_count} คน)
                  </option>
                ))
              )}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-muted">
              กรองรายวิชา (ถ้ามี)
            </label>
            <select
              value={selectedSubjectId}
              onChange={(e) => {
                setLoadingReport(true);
                setSelectedSubjectId(e.target.value);
              }}
              className="w-60 rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground"
            >
              <option value="">ทุกรายวิชา</option>
              {(report?.meta.subjects ?? []).map((s) => (
                <option key={s.id} value={s.id}>
                  {s.code} {s.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <button
          type="button"
          disabled={!report || loadingReport}
          onClick={handleExportExcel}
          className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
        >
          <Download className="h-4 w-4" />
          Export Excel (.xlsx) ครบ 2 ชีต
        </button>
      </section>

      {/* Sheet Switch Tabs */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setActiveSheet("paphor5")}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors cursor-pointer ${
            activeSheet === "paphor5"
              ? "bg-accent text-white shadow-xs"
              : "border border-border bg-surface text-muted hover:text-foreground"
          }`}
        >
          <FileSpreadsheet className="h-4 w-4" />
          ชีตที่ 1: ปพ.5 (แยกตัวชี้วัด สพฐ.)
        </button>

        <button
          type="button"
          onClick={() => setActiveSheet("vpa")}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors cursor-pointer ${
            activeSheet === "vpa"
              ? "bg-accent text-white shadow-xs"
              : "border border-border bg-surface text-muted hover:text-foreground"
          }`}
        >
          <TrendingUp className="h-4 w-4" />
          ชีตที่ 2: วPA เปรียบเทียบ (Pre vs Post)
        </button>
      </div>

      {/* Preview Table */}
      <section className="overflow-hidden rounded-2xl border border-border bg-surface shadow-xs">
        {loadingReport || (!report && selectedClassroomId) ? (
          <div className="p-10 text-center text-sm text-muted">
            <Loader2 className="mx-auto mb-2 h-6 w-6 animate-spin text-accent" />
            กำลังประมวลผลคะแนนจากฐานข้อมูล...
          </div>
        ) : !report ? (
          <div className="p-10 text-center text-sm text-muted">
            <BarChart3 className="mx-auto mb-2 h-8 w-8" />
            กรุณาเลือกห้องเรียนเพื่อดูตัวอย่างรายงาน
          </div>
        ) : activeSheet === "paphor5" ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-surface-muted text-xs font-semibold text-muted">
                <tr>
                  <th className="px-4 py-3 whitespace-nowrap">เลขที่</th>
                  <th className="px-4 py-3 whitespace-nowrap">รหัสนักเรียน</th>
                  <th className="px-4 py-3 whitespace-nowrap">ชื่อ-สกุล</th>
                  {report.paphor5.columns.map((col) => (
                    <th key={col.session_id} className="px-4 py-3 min-w-44">
                      <span className="block text-accent">
                        {col.indicator_code}
                      </span>
                      <span className="block text-[11px] font-normal text-muted">
                        [{col.exam_type === "post" ? "Post" : "Pre"}] เต็ม{" "}
                        {col.max_points}
                      </span>
                    </th>
                  ))}
                  <th className="px-4 py-3 whitespace-nowrap text-right text-foreground">
                    รวมคะแนนเก็บ (เต็ม {report.paphor5.max_total})
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {report.paphor5.rows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={4 + report.paphor5.columns.length}
                      className="px-4 py-8 text-center text-muted"
                    >
                      ยังไม่มีนักเรียนในห้องเรียนนี้
                    </td>
                  </tr>
                ) : (
                  report.paphor5.rows.map((row) => (
                    <tr key={row.student_id}>
                      <td className="px-4 py-3 font-mono text-xs text-muted">
                        {row.no}
                      </td>
                      <td className="px-4 py-3 font-mono font-semibold text-foreground">
                        {row.student_code}
                      </td>
                      <td className="px-4 py-3 font-medium text-foreground whitespace-nowrap">
                        {row.full_name}
                      </td>
                      {report.paphor5.columns.map((col) => (
                        <td
                          key={col.session_id}
                          className="px-4 py-3 font-mono text-foreground"
                        >
                          {row.scores[col.session_id] !== null
                            ? row.scores[col.session_id]
                            : "-"}
                        </td>
                      ))}
                      <td className="px-4 py-3 text-right font-mono font-bold text-accent">
                        {row.total_score}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Summary KPI Cards */}
            <div className="grid gap-3 border-b border-border bg-background p-4 sm:grid-cols-4">
              <div className="rounded-xl border border-border bg-surface p-3">
                <p className="text-xs text-muted">ค่าเฉลี่ย Pre-test</p>
                <p className="mt-1 font-heading text-xl font-bold text-foreground">
                  {report.vpa.summary.avg_pre} ({report.vpa.summary.avg_pre_percent}%)
                </p>
              </div>
              <div className="rounded-xl border border-border bg-surface p-3">
                <p className="text-xs text-muted">ค่าเฉลี่ย Post-test</p>
                <p className="mt-1 font-heading text-xl font-bold text-emerald-600 dark:text-emerald-400">
                  {report.vpa.summary.avg_post} ({report.vpa.summary.avg_post_percent}%)
                </p>
              </div>
              <div className="rounded-xl border border-border bg-surface p-3">
                <p className="text-xs text-muted">พัฒนาการเฉลี่ย (Post - Pre)</p>
                <p className="mt-1 font-heading text-xl font-bold text-accent">
                  {report.vpa.summary.avg_growth >= 0 ? "+" : ""}
                  {report.vpa.summary.avg_growth}
                </p>
              </div>
              <div className="rounded-xl border border-border bg-surface p-3">
                <p className="text-xs text-muted">ร้อยละพัฒนาการเฉลี่ย</p>
                <p className="mt-1 font-heading text-xl font-bold text-accent">
                  {report.vpa.summary.avg_growth_percent >= 0 ? "+" : ""}
                  {report.vpa.summary.avg_growth_percent}%
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-surface-muted text-xs font-semibold text-muted">
                  <tr>
                    <th className="px-4 py-3">เลขที่</th>
                    <th className="px-4 py-3">รหัส</th>
                    <th className="px-4 py-3">ชื่อ-สกุล</th>
                    <th className="px-4 py-3">
                      Pre-test (เต็ม {report.vpa.pre_max})
                    </th>
                    <th className="px-4 py-3">
                      Post-test (เต็ม {report.vpa.post_max})
                    </th>
                    <th className="px-4 py-3">พัฒนาการ (Post - Pre)</th>
                    <th className="px-4 py-3">พัฒนาการ (%)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {report.vpa.rows.map((row) => (
                    <tr key={row.student_code}>
                      <td className="px-4 py-3 font-mono text-xs text-muted">
                        {row.no}
                      </td>
                      <td className="px-4 py-3 font-mono font-semibold text-foreground">
                        {row.student_code}
                      </td>
                      <td className="px-4 py-3 font-medium text-foreground">
                        {row.full_name}
                      </td>
                      <td className="px-4 py-3 font-mono text-foreground">
                        {row.pre_score !== null
                          ? `${row.pre_score} (${row.pre_percent}%)`
                          : "-"}
                      </td>
                      <td className="px-4 py-3 font-mono text-foreground">
                        {row.post_score !== null
                          ? `${row.post_score} (${row.post_percent}%)`
                          : "-"}
                      </td>
                      <td className="px-4 py-3 font-mono font-bold">
                        {row.growth === null ? (
                          "-"
                        ) : (
                          <span
                            className={
                              row.growth >= 0
                                ? "text-emerald-600 dark:text-emerald-400"
                                : "text-red-500"
                            }
                          >
                            {row.growth >= 0 ? `+${row.growth}` : row.growth}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 font-mono text-muted">
                        {row.growth_percent !== null
                          ? `${row.growth_percent >= 0 ? "+" : ""}${row.growth_percent}%`
                          : "-"}
                      </td>
                    </tr>
                  ))}
                  {/* Summary Footer Row */}
                  <tr className="bg-accent-soft/50 font-bold">
                    <td colSpan={3} className="px-4 py-3 text-foreground">
                      ค่าเฉลี่ยของทั้งห้อง (Pre {report.vpa.summary.pre_count} คน / Post{" "}
                      {report.vpa.summary.post_count} คน)
                    </td>
                    <td className="px-4 py-3 font-mono text-foreground">
                      {report.vpa.summary.avg_pre} (
                      {report.vpa.summary.avg_pre_percent}%)
                    </td>
                    <td className="px-4 py-3 font-mono text-foreground">
                      {report.vpa.summary.avg_post} (
                      {report.vpa.summary.avg_post_percent}%)
                    </td>
                    <td className="px-4 py-3 font-mono text-accent">
                      {report.vpa.summary.avg_growth >= 0 ? "+" : ""}
                      {report.vpa.summary.avg_growth}
                    </td>
                    <td className="px-4 py-3 font-mono text-accent">
                      {report.vpa.summary.avg_growth_percent >= 0 ? "+" : ""}
                      {report.vpa.summary.avg_growth_percent}%
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
