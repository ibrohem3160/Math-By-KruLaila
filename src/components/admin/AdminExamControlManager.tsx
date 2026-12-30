"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  LockOpen,
  LogOut,
  Plus,
  Radio,
  RefreshCw,
  ShieldAlert,
  Trash2,
  Users,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { AdminSubNav } from "./AdminSubNav";

interface ExamOption {
  id: string;
  exam_type: "pre" | "post";
  title: string | null;
  questions_count: number;
  time_limit_min: number;
}

interface ClassroomOption {
  id: string;
  grade_level: number;
  room_number: string;
  student_count: number;
}

interface SessionItem {
  id: string;
  exam_id: string;
  classroom_id: string;
  room_code_4digit: string;
  is_open: boolean;
  reveal_answers: boolean;
  opened_at: string | null;
  exams:
    | {
        id: string;
        exam_type: "pre" | "post";
        title: string | null;
        time_limit_min: number;
        max_attempts: number;
        questions_count: number;
      }
    | Array<{
        id: string;
        exam_type: "pre" | "post";
        title: string | null;
        time_limit_min: number;
        max_attempts: number;
        questions_count: number;
      }>
    | null;
  classrooms:
    | { id: string; grade_level: number; room_number: string }
    | Array<{ id: string; grade_level: number; room_number: string }>
    | null;
}

interface MonitorStudentRow {
  student_id: string;
  student_code: string;
  full_name: string;
  nickname: string | null;
  status: "not_started" | "in_progress" | "submitted" | "graded";
  latest_attempt_no: number;
  attempts_count: number;
  best_score: number;
  attempts: Array<{
    id: string;
    attempt_no: number;
    status: string;
    total_score: number;
    tab_switch_count: number;
    tab_away_sec: number;
  }>;
  tab_switch_count: number;
  tab_away_sec: number;
}

export function AdminExamControlManager({
  adminEmail,
  adminName,
}: {
  adminEmail: string;
  adminName: string | null;
}) {
  const router = useRouter();
  const channelRef = useRef<ReturnType<ReturnType<typeof createClient>["channel"]> | null>(null);

  const [exams, setExams] = useState<ExamOption[]>([]);
  const [classrooms, setClassrooms] = useState<ClassroomOption[]>([]);
  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const [selectedSessionId, setSelectedSessionId] = useState("");
  const [monitorRows, setMonitorRows] = useState<MonitorStudentRow[]>([]);
  const [realtimeConnected, setRealtimeConnected] = useState(false);

  const [newExamId, setNewExamId] = useState("");
  const [newClassroomId, setNewClassroomId] = useState("");
  const [openImmediately, setOpenImmediately] = useState(true);

  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [notice, setNotice] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const showNotice = useCallback((type: "success" | "error", text: string) => {
    setNotice({ type, text });
  }, []);

  const loadMonitor = useCallback(async (sessionId: string) => {
    if (!sessionId) return;
    try {
      const res = await fetch(
        `/api/admin/exam-sessions?session_id=${encodeURIComponent(sessionId)}`,
        { cache: "no-store" }
      );
      if (!res.ok) return;
      const data = (await res.json()) as {
        session?: SessionItem;
        monitor?: MonitorStudentRow[];
      };
      if (data.monitor) setMonitorRows(data.monitor);
      if (data.session) {
        setSessions((prev) =>
          prev.map((s) => (s.id === data.session!.id ? { ...s, ...data.session } : s))
        );
      }
    } catch {
      // Ignore transient network errors
    }
  }, []);

  // Initial load: exams, classrooms, sessions
  useEffect(() => {
    let active = true;

    Promise.all([
      fetch("/api/admin/exams", { cache: "no-store" }).then((r) => r.json()),
      fetch("/api/admin/classrooms", { cache: "no-store" }).then((r) => r.json()),
      fetch("/api/admin/exam-sessions", { cache: "no-store" }).then((r) => r.json()),
    ])
      .then(([examData, roomData, sessData]) => {
        if (!active) return;
        const exList = (examData as { exams?: ExamOption[] }).exams ?? [];
        const rmList = (roomData as { classrooms?: ClassroomOption[] }).classrooms ?? [];
        const seList = (sessData as { sessions?: SessionItem[] }).sessions ?? [];
        setExams(exList);
        setClassrooms(rmList);
        setSessions(seList);
        if (exList.length > 0) setNewExamId(exList[0].id);
        if (rmList.length > 0) setNewClassroomId(rmList[0].id);
        if (seList.length > 0) setSelectedSessionId(seList[0].id);
      })
      .catch(() => {
        if (active) showNotice("error", "โหลดข้อมูลห้องควบคุมการสอบไม่สำเร็จ");
      });

    return () => {
      active = false;
    };
  }, [showNotice]);

  // Subscribe to Supabase Realtime (Broadcast + Postgres Changes) for selected session
  useEffect(() => {
    if (!selectedSessionId) return;
    let active = true;

    fetch(
      `/api/admin/exam-sessions?session_id=${encodeURIComponent(selectedSessionId)}`,
      { cache: "no-store" }
    )
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        const payload = data as {
          session?: SessionItem;
          monitor?: MonitorStudentRow[];
        };
        if (payload.monitor) setMonitorRows(payload.monitor);
        if (payload.session) {
          setSessions((prev) =>
            prev.map((s) =>
              s.id === payload.session!.id ? { ...s, ...payload.session } : s
            )
          );
        }
      })
      .catch(() => {
        // Ignore transient network errors
      });

    const supabase = createClient();
    const channel = supabase
      .channel(`exam-session:${selectedSessionId}`, {
        config: { broadcast: { self: false } },
      })
      .on("broadcast", { event: "attempt_updated" }, () => {
        if (active) void loadMonitor(selectedSessionId);
      })
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "exam_attempts",
          filter: `session_id=eq.${selectedSessionId}`,
        },
        () => {
          if (active) void loadMonitor(selectedSessionId);
        }
      )
      .subscribe((status) => {
        if (active) {
          setRealtimeConnected(status === "SUBSCRIBED");
        }
      });

    channelRef.current = channel;

    // Fallback sync every 10s
    const intervalId = window.setInterval(() => {
      if (active) void loadMonitor(selectedSessionId);
    }, 10000);

    return () => {
      active = false;
      window.clearInterval(intervalId);
      setRealtimeConnected(false);
      channelRef.current = null;
      void supabase.removeChannel(channel);
    };
  }, [selectedSessionId, loadMonitor]);

  const selectedSession = useMemo(
    () => sessions.find((s) => s.id === selectedSessionId) ?? null,
    [sessions, selectedSessionId]
  );

  const stats = useMemo(() => {
    let inProgress = 0;
    let submitted = 0;
    let flagged = 0;
    for (const row of monitorRows) {
      if (row.status === "in_progress") inProgress += 1;
      if (row.status === "submitted" || row.status === "graded") submitted += 1;
      if (row.tab_switch_count > 0) flagged += 1;
    }
    return { total: monitorRows.length, inProgress, submitted, flagged };
  }, [monitorRows]);

  async function broadcastSessionChange(payload: {
    is_open: boolean;
    reveal_answers: boolean;
  }) {
    try {
      await channelRef.current?.send({
        type: "broadcast",
        event: "session_updated",
        payload,
      });
    } catch {
      // Broadcast best-effort; students also poll/re-fetch
    }
  }

  async function handleCreateSession(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!newExamId || !newClassroomId) return;
    setBusyAction("create-session");
    setNotice(null);

    try {
      const res = await fetch("/api/admin/exam-sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          exam_id: newExamId,
          classroom_id: newClassroomId,
          is_open: openImmediately,
        }),
      });
      const data = (await res.json()) as {
        session?: { id: string; room_code_4digit: string };
        error?: string;
      };
      if (!res.ok || !data.session) {
        showNotice("error", data.error ?? "เปิดห้องสอบไม่สำเร็จ");
        return;
      }

      const listRes = await fetch("/api/admin/exam-sessions", { cache: "no-store" });
      const listData = (await listRes.json()) as { sessions?: SessionItem[] };
      setSessions(listData.sessions ?? []);
      setSelectedSessionId(data.session.id);
      showNotice(
        "success",
        `สร้างห้องสอบเรียบร้อย รหัสเปิดห้องสอบคือ ${data.session.room_code_4digit}`
      );
    } finally {
      setBusyAction(null);
    }
  }

  async function handlePatchSession(updates: {
    is_open?: boolean;
    reveal_answers?: boolean;
    regenerate_code?: boolean;
  }) {
    if (!selectedSession) return;
    setBusyAction("patch-session");
    setNotice(null);

    try {
      const res = await fetch("/api/admin/exam-sessions", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: selectedSession.id,
          ...updates,
        }),
      });
      const data = (await res.json()) as {
        session?: {
          id: string;
          is_open: boolean;
          reveal_answers: boolean;
          room_code_4digit: string;
        };
        error?: string;
      };
      if (!res.ok || !data.session) {
        showNotice("error", data.error ?? "อัปเดตสถานะห้องสอบไม่สำเร็จ");
        return;
      }

      setSessions((prev) =>
        prev.map((s) =>
          s.id === data.session!.id ? { ...s, ...data.session } : s
        )
      );

      await broadcastSessionChange({
        is_open: data.session.is_open,
        reveal_answers: data.session.reveal_answers,
      });

      if (updates.reveal_answers === true) {
        showNotice(
          "success",
          "เปิดเฉลยทั้งห้องเรียบร้อยแล้ว หน้าจอนักเรียนทุกคนจะอัปเดตทันทีผ่าน Realtime"
        );
      } else if (updates.reveal_answers === false) {
        showNotice("success", "ซ่อนเฉลยเรียบร้อยแล้ว");
      } else if (updates.regenerate_code) {
        showNotice(
          "success",
          `สุ่มรหัสเปิดห้องสอบใหม่เป็น ${data.session.room_code_4digit} แล้ว`
        );
      } else {
        showNotice(
          "success",
          data.session.is_open
            ? "เปิดรับการเข้าสอบสำหรับห้องนี้แล้ว"
            : "ปิดรับการเข้าสอบแล้ว"
        );
      }
    } finally {
      setBusyAction(null);
    }
  }

  async function handleDeleteSession(id: string) {
    if (!window.confirm("ต้องการลบห้องสอบนี้และประวัติการสอบในรอบนี้หรือไม่?")) return;
    setBusyAction(`del-sess-${id}`);
    try {
      const res = await fetch(
        `/api/admin/exam-sessions?id=${encodeURIComponent(id)}`,
        { method: "DELETE" }
      );
      if (!res.ok) {
        showNotice("error", "ลบห้องสอบไม่สำเร็จ");
        return;
      }
      const next = sessions.filter((s) => s.id !== id);
      setSessions(next);
      setSelectedSessionId(next[0]?.id ?? "");
      if (next.length === 0) setMonitorRows([]);
    } finally {
      setBusyAction(null);
    }
  }

  async function handleAdminLogout() {
    setBusyAction("logout");
    try {
      await fetch("/api/auth/admin/logout", { method: "POST" });
    } finally {
      router.replace("/admin/login");
      router.refresh();
    }
  }

  const getExamMeta = (s: SessionItem) =>
    Array.isArray(s.exams) ? s.exams[0] : s.exams;
  const getRoomMeta = (s: SessionItem) =>
    Array.isArray(s.classrooms) ? s.classrooms[0] : s.classrooms;

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6 sm:py-10">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-surface p-5 shadow-xs sm:p-6">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-3 py-1 text-xs font-semibold text-accent">
              Realtime Exam Control Room • Sprint 3
            </span>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${
                realtimeConnected
                  ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                  : "bg-surface-muted text-muted"
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  realtimeConnected ? "animate-pulse bg-emerald-500" : "bg-slate-400"
                }`}
              />
              {realtimeConnected ? "Realtime เชื่อมต่อแล้ว" : "รอเชื่อมต่อห้องสอบ"}
            </span>
          </div>
          <h1 className="mt-2 font-heading text-2xl font-bold text-foreground sm:text-3xl">
            ห้องควบคุมการสอบแบบ Realtime
          </h1>
          <p className="mt-1 text-sm text-muted">
            เข้าสู่ระบบโดย {adminName ? `${adminName} (${adminEmail})` : adminEmail}
          </p>
        </div>

        <button
          type="button"
          onClick={handleAdminLogout}
          disabled={busyAction === "logout"}
          className="inline-flex items-center gap-2 rounded-xl border border-border bg-background px-4 py-2.5 text-sm font-semibold text-foreground hover:bg-surface-muted cursor-pointer"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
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

      {/* Create Session + Session Selector */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="rounded-2xl border border-border bg-surface p-5 shadow-xs lg:col-span-5">
          <h2 className="flex items-center gap-2 font-heading text-base font-bold text-foreground">
            <Plus className="h-4 w-4 text-accent" />
            สร้างรอบเปิดสอบรายห้อง
          </h2>

          <form onSubmit={handleCreateSession} className="mt-3 space-y-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-muted">
                เลือกชุดข้อสอบ
              </label>
              <select
                required
                value={newExamId}
                onChange={(e) => setNewExamId(e.target.value)}
                className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground"
              >
                <option value="">-- เลือกชุดข้อสอบ --</option>
                {exams.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    [{ex.exam_type === "post" ? "Post" : "Pre"}]{" "}
                    {ex.title || "ชุดข้อสอบ"} ({ex.questions_count} ข้อ)
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-muted">
                เลือกห้องเรียน
              </label>
              <select
                required
                value={newClassroomId}
                onChange={(e) => setNewClassroomId(e.target.value)}
                className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground"
              >
                <option value="">-- เลือกห้องเรียน --</option>
                {classrooms.map((c) => (
                  <option key={c.id} value={c.id}>
                    ม.{c.grade_level}/{c.room_number} ({c.student_count} คน)
                  </option>
                ))}
              </select>
            </div>

            <label className="flex items-center gap-2 text-xs font-medium text-muted">
              <input
                type="checkbox"
                checked={openImmediately}
                onChange={(e) => setOpenImmediately(e.target.checked)}
                className="h-4 w-4 accent-accent"
              />
              เปิดห้องสอบให้นักเรียนเข้าทำทันที (สุ่มรหัส 4 หลักอัตโนมัติ)
            </label>

            <button
              type="submit"
              disabled={!newExamId || !newClassroomId || busyAction === "create-session"}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-white hover:bg-accent-hover disabled:opacity-50 cursor-pointer"
            >
              {busyAction === "create-session" ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Radio className="h-4 w-4" />
              )}
              เปิดห้องสอบรายห้อง
            </button>
          </form>
        </section>

        <section className="rounded-2xl border border-border bg-surface p-5 shadow-xs lg:col-span-7">
          <h2 className="font-heading text-base font-bold text-foreground">
            ห้องสอบทั้งหมด ({sessions.length})
          </h2>

          <div className="mt-3 max-h-60 space-y-2 overflow-y-auto pr-1">
            {sessions.length === 0 ? (
              <p className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted">
                ยังไม่มีห้องสอบที่เปิดไว้
              </p>
            ) : (
              sessions.map((sess) => {
                const exam = getExamMeta(sess);
                const room = getRoomMeta(sess);
                const isSelected = sess.id === selectedSessionId;
                return (
                  <div
                    key={sess.id}
                    className={`flex items-center justify-between gap-2 rounded-xl border p-3 transition-colors ${
                      isSelected
                        ? "border-accent bg-accent-soft/60"
                        : "border-border bg-background hover:bg-surface-muted"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedSessionId(sess.id)}
                      className="flex-1 text-left cursor-pointer"
                    >
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                        <span
                          className={`rounded-full px-2 py-0.5 font-semibold ${
                            sess.is_open
                              ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                              : "bg-surface-muted text-muted"
                          }`}
                        >
                          {sess.is_open ? "กำลังเปิดสอบ" : "ปิดสอบแล้ว"}
                        </span>
                        {sess.reveal_answers ? (
                          <span className="rounded-full bg-sky-500/15 px-2 py-0.5 font-semibold text-sky-700 dark:text-sky-300">
                            เปิดเฉลยแล้ว
                          </span>
                        ) : null}
                        <span className="font-mono font-bold text-accent">
                          รหัส: {sess.room_code_4digit}
                        </span>
                      </div>
                      <p className="mt-1 text-sm font-semibold text-foreground">
                        {room ? `ม.${room.grade_level}/${room.room_number}` : "ห้องเรียน"} •{" "}
                        {exam?.title || "ชุดข้อสอบ"}
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDeleteSession(sess.id)}
                      className="rounded-lg p-1.5 text-muted hover:text-red-500 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>

      {/* Active Control Console + Live Monitor Table */}
      {selectedSession ? (
        <section className="space-y-5 rounded-2xl border border-border bg-surface p-5 shadow-xs sm:p-6">
          {/* Projector Room Code + Master Controls */}
          <div className="grid gap-4 lg:grid-cols-12 items-center">
            <div className="rounded-2xl border-2 border-accent/30 bg-background p-4 text-center lg:col-span-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                รหัสเปิดห้องสอบ 4 หลัก (แจ้งนักเรียนหน้าห้อง)
              </p>
              <p className="mt-1 font-mono text-4xl font-extrabold tracking-[0.25em] text-accent">
                {selectedSession.room_code_4digit}
              </p>
              <button
                type="button"
                disabled={busyAction === "patch-session"}
                onClick={() => handlePatchSession({ regenerate_code: true })}
                className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-muted hover:text-accent cursor-pointer"
              >
                <KeyRound className="h-3.5 w-3.5" />
                สุ่มรหัส 4 หลักใหม่
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-3 lg:col-span-8">
              <button
                type="button"
                disabled={busyAction === "patch-session"}
                onClick={() =>
                  handlePatchSession({ is_open: !selectedSession.is_open })
                }
                className={`inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold text-white shadow-xs transition-colors cursor-pointer disabled:opacity-50 ${
                  selectedSession.is_open
                    ? "bg-red-600 hover:bg-red-700"
                    : "bg-emerald-600 hover:bg-emerald-700"
                }`}
              >
                {selectedSession.is_open ? (
                  <>
                    <Lock className="h-4 w-4" />
                    ปิดห้องสอบ
                  </>
                ) : (
                  <>
                    <LockOpen className="h-4 w-4" />
                    เปิดห้องสอบ
                  </>
                )}
              </button>

              <button
                type="button"
                disabled={busyAction === "patch-session"}
                onClick={() =>
                  handlePatchSession({
                    reveal_answers: !selectedSession.reveal_answers,
                  })
                }
                className={`inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold shadow-xs transition-colors cursor-pointer disabled:opacity-50 ${
                  selectedSession.reveal_answers
                    ? "border border-border bg-surface-muted text-foreground hover:bg-border"
                    : "bg-accent text-white hover:bg-accent-hover"
                }`}
              >
                {selectedSession.reveal_answers ? (
                  <>
                    <EyeOff className="h-4 w-4" />
                    ซ่อนเฉลย
                  </>
                ) : (
                  <>
                    <Eye className="h-4 w-4" />
                    เปิดเฉลยทั้งห้อง (Realtime)
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => void loadMonitor(selectedSession.id)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-4 py-3 text-sm font-medium text-foreground hover:bg-surface-muted cursor-pointer"
              >
                <RefreshCw className="h-4 w-4" />
                รีเฟรชสด
              </button>
            </div>
          </div>

          {/* Live Counters */}
          <div className="grid gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-border bg-background p-3.5">
              <p className="text-xs text-muted">นักเรียนในห้อง</p>
              <p className="mt-1 font-heading text-2xl font-bold text-foreground">
                {stats.total} คน
              </p>
            </div>
            <div className="rounded-xl border border-border bg-background p-3.5">
              <p className="text-xs text-muted">กำลังทำข้อสอบ</p>
              <p className="mt-1 font-heading text-2xl font-bold text-sky-600 dark:text-sky-400">
                {stats.inProgress} คน
              </p>
            </div>
            <div className="rounded-xl border border-border bg-background p-3.5">
              <p className="text-xs text-muted">ส่งคำตอบแล้ว</p>
              <p className="mt-1 font-heading text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                {stats.submitted} คน
              </p>
            </div>
            <div className="rounded-xl border border-border bg-background p-3.5">
              <p className="text-xs text-muted">พบการสลับหน้าจอ</p>
              <p className="mt-1 font-heading text-2xl font-bold text-amber-600 dark:text-amber-400">
                {stats.flagged} คน
              </p>
            </div>
          </div>

          {/* Live Student Table */}
          <div className="overflow-x-auto rounded-xl border border-border">
            <table className="w-full text-left text-sm">
              <thead className="bg-surface-muted text-xs font-semibold uppercase tracking-wide text-muted">
                <tr>
                  <th className="px-4 py-3">รหัส</th>
                  <th className="px-4 py-3">ชื่อ-นามสกุล</th>
                  <th className="px-4 py-3">สถานะ</th>
                  <th className="px-4 py-3">รอบที่ทำ / คะแนนแต่ละรอบ</th>
                  <th className="px-4 py-3">คะแนนสูงสุด (ปพ.5)</th>
                  <th className="px-4 py-3">สลับหน้าจอ (Tab-Switch)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border bg-surface">
                {monitorRows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-4 py-8 text-center text-sm text-muted"
                    >
                      <Users className="mx-auto mb-2 h-6 w-6" />
                      ยังไม่มีนักเรียนในห้องเรียนนี้
                    </td>
                  </tr>
                ) : (
                  monitorRows.map((row) => (
                    <tr
                      key={row.student_id}
                      className={
                        row.tab_switch_count >= 3
                          ? "bg-red-500/5"
                          : row.tab_switch_count > 0
                            ? "bg-amber-500/5"
                            : ""
                      }
                    >
                      <td className="px-4 py-3 font-mono font-semibold text-foreground">
                        {row.student_code}
                      </td>
                      <td className="px-4 py-3 font-medium text-foreground">
                        {row.full_name}
                      </td>
                      <td className="px-4 py-3">
                        {row.status === "in_progress" ? (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-500/15 px-2.5 py-0.5 text-xs font-semibold text-sky-700 dark:text-sky-300">
                            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-sky-500" />
                            กำลังทำ (รอบ {row.latest_attempt_no})
                          </span>
                        ) : row.status === "submitted" || row.status === "graded" ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            ส่งแล้ว
                          </span>
                        ) : (
                          <span className="rounded-full bg-surface-muted px-2.5 py-0.5 text-xs text-muted">
                            ยังไม่เข้าสอบ
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-muted">
                        {row.attempts.length === 0
                          ? "-"
                          : row.attempts
                              .map(
                                (a) =>
                                  `รอบ ${a.attempt_no}: ${a.status === "in_progress" ? "กำลังทำ" : `${a.total_score} คะแนน`}`
                              )
                              .join(" | ")}
                      </td>
                      <td className="px-4 py-3 font-mono font-bold text-foreground">
                        {row.attempts.some(
                          (a) => a.status === "submitted" || a.status === "graded"
                        )
                          ? row.best_score
                          : "-"}
                      </td>
                      <td className="px-4 py-3">
                        {row.tab_switch_count > 0 ? (
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold ${
                              row.tab_switch_count >= 3
                                ? "bg-red-500/15 text-red-700 dark:text-red-300"
                                : "bg-amber-500/15 text-amber-800 dark:text-amber-300"
                            }`}
                          >
                            <ShieldAlert className="h-3.5 w-3.5" />
                            {row.tab_switch_count} ครั้ง ({row.tab_away_sec} วินาที)
                          </span>
                        ) : (
                          <span className="text-xs text-emerald-600 dark:text-emerald-400">
                            ปกติ (0 ครั้ง)
                          </span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}
    </div>
  );
}
