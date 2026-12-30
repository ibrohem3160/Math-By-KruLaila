"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Award,
  BookOpen,
  CheckCircle2,
  Loader2,
  LogOut,
  ShieldCheck,
  Sigma,
} from "lucide-react";
import type { AuthenticatedStudent } from "@/lib/auth/student";

export function StudentPortalClient({
  student,
}: {
  student: AuthenticatedStudent;
}) {
  const router = useRouter();
  const [loggingOut, setLoggingOut] = useState(false);

  // ตรวจสอบ Single Active Session อัตโนมัติเมื่อสลับกลับมาหน้านี้หรือทุก 15 วินาที
  // หากมีการล็อกอินซ้อนบนอุปกรณ์อื่น เครื่องเก่าจะถูกดีดกลับไปหน้า /login ทันที
  useEffect(() => {
    let active = true;

    async function verifyActiveSession() {
      try {
        const res = await fetch("/api/auth/student/me", {
          cache: "no-store",
        });
        if (!active) return;

        if (res.status === 401) {
          const payload = (await res.json()) as { reason?: string };
          const target =
            payload.reason === "session_replaced"
              ? "/login?reason=session_replaced"
              : "/login";
          router.replace(target);
        }
      } catch {
        // Ignore transient network errors
      }
    }

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        void verifyActiveSession();
      }
    };

    const handleFocus = () => {
      void verifyActiveSession();
    };

    const intervalId = window.setInterval(() => {
      void verifyActiveSession();
    }, 15000);

    window.addEventListener("focus", handleFocus);
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      active = false;
      window.clearInterval(intervalId);
      window.removeEventListener("focus", handleFocus);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [router]);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/student/logout", { method: "POST" });
    } finally {
      router.replace("/login");
      router.refresh();
    }
  }

  const classroomLabel = student.classroom
    ? `ม.${student.classroom.grade_level}/${student.classroom.room_number}`
    : "ยังไม่ระบุห้องเรียน";

  const termLabel = student.classroom?.term
    ? `ภาคเรียนที่ ${student.classroom.term.semester}/${student.classroom.term.year}`
    : "ภาคเรียนปัจจุบัน";

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6 sm:py-12">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-surface p-6 shadow-xs">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-700 dark:text-emerald-300">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            Single Active Session ทำงานอยู่ (ล็อก 1 เครื่อง/คน)
          </div>
          <h1 className="mt-3 font-heading text-2xl font-bold text-foreground sm:text-3xl">
            สวัสดี, {student.nickname || student.full_name}
          </h1>
          <p className="mt-1 text-sm text-muted">
            {student.full_name} • รหัสนักเรียน {student.student_code} •{" "}
            {classroomLabel} ({termLabel})
          </p>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          disabled={loggingOut}
          className="inline-flex items-center gap-2 rounded-xl border border-border bg-background px-4 py-2.5 text-sm font-semibold text-foreground transition-colors hover:bg-surface-muted disabled:opacity-60 cursor-pointer"
        >
          {loggingOut ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <LogOut className="h-4 w-4" aria-hidden="true" />
          )}
          ออกจากระบบ
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-border bg-surface p-5 shadow-xs">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted">
            <BookOpen className="h-4 w-4 text-accent" aria-hidden="true" />
            ห้องเรียนของฉัน
          </div>
          <p className="mt-2 font-heading text-2xl font-bold text-foreground">
            {classroomLabel}
          </p>
          <p className="mt-1 text-xs text-muted">{termLabel}</p>
        </div>

        <div className="rounded-2xl border border-border bg-surface p-5 shadow-xs">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted">
            <Award className="h-4 w-4 text-amber-500" aria-hidden="true" />
            คะแนนสะสม EXP
          </div>
          <p className="mt-2 font-heading text-2xl font-bold text-foreground">
            {student.exp_points.toLocaleString("th-TH")} EXP
          </p>
          <p className="mt-1 text-xs text-muted">พร้อมสะสมใน Sprint ถัดไป</p>
        </div>

        <div className="rounded-2xl border border-border bg-surface p-5 shadow-xs">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted">
            <CheckCircle2 className="h-4 w-4 text-emerald-500" aria-hidden="true" />
            สถานะการเชื่อมต่อ
          </div>
          <p className="mt-2 font-heading text-lg font-semibold text-emerald-600 dark:text-emerald-400">
            ยืนยันตัวตนสำเร็จ
          </p>
          <p className="mt-1 text-xs text-muted">
            หากล็อกอินเครื่องอื่น เครื่องนี้จะถูกดีดออกทันที
          </p>
        </div>
      </div>

      <div className="rounded-2xl border border-border bg-surface p-6 shadow-xs">
        <h2 className="font-heading text-lg font-semibold text-foreground">
          พื้นที่บทเรียนและแบบทดสอบ (กำลังพัฒนาใน Sprint 2–3)
        </h2>
        <p className="mt-2 text-sm text-muted">
          ใน Sprint 2 จะเชื่อมต่อรายวิชาพื้นฐานและเพิ่มเติมตามระดับชั้นของคุณ
          พร้อมวิดีโอบทเรียน Interactive Checkpoint, กราฟ Desmos และคลังทบทวน ม.1–ม.6
        </p>
        <div className="mt-4">
          <Link
            href="/math-test"
            className="inline-flex items-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-accent-hover"
          >
            <Sigma className="h-4 w-4" aria-hidden="true" />
            ทดลองใช้งานหน้าสมการ KaTeX
          </Link>
        </div>
      </div>
    </div>
  );
}
