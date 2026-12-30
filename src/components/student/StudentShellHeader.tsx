"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Award,
  BookOpen,
  Gift,
  Globe,
  Loader2,
  LogOut,
  ShieldCheck,
  Trophy,
  UserRound,
} from "lucide-react";
import type { AuthenticatedStudent } from "@/lib/auth/student";
import { computeLevelInfo } from "@/lib/gamification";
import { StudentAvatar } from "./StudentAvatar";

interface StudentShellHeaderProps {
  student: AuthenticatedStudent;
  crossGradeLibraryEnabled: boolean;
}

export function StudentShellHeader({
  student,
  crossGradeLibraryEnabled,
}: StudentShellHeaderProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [loggingOut, setLoggingOut] = useState(false);

  // Single Active Session watcher (ดีดเครื่องเก่าออกทันทีถ้าล็อกอินซ้อนบนเครื่องอื่น)
  useEffect(() => {
    let active = true;

    async function verifyActiveSession() {
      try {
        const res = await fetch("/api/auth/student/me", { cache: "no-store" });
        if (!active) return;

        if (res.status === 401) {
          const payload = (await res.json()) as { reason?: string };
          router.replace(
            payload.reason === "session_replaced"
              ? "/login?reason=session_replaced"
              : "/login"
          );
        }
      } catch {
        // Ignore transient network drops
      }
    }

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        void verifyActiveSession();
      }
    };
    const handleFocus = () => void verifyActiveSession();
    const intervalId = window.setInterval(() => void verifyActiveSession(), 15000);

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
    : "ยังไม่ระบุห้อง";

  const termLabel = student.classroom?.term
    ? `เทอม ${student.classroom.term.semester}/${student.classroom.term.year}`
    : "";

  const levelInfo = computeLevelInfo(student.exp_points);

  const navItems = [
    { href: "/dashboard", label: `ห้องเรียน (${classroomLabel})`, icon: BookOpen },
    ...(crossGradeLibraryEnabled
      ? [{ href: "/library", label: "คลังทบทวน ม.1–ม.6", icon: Globe }]
      : []),
    { href: "/leaderboard", label: "Leaderboard", icon: Trophy },
    { href: "/rewards", label: "ร้านค้าแลกสิทธิ์", icon: Gift },
    { href: "/profile", label: "โปรไฟล์ของฉัน", icon: UserRound },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-surface p-5 shadow-xs sm:p-6">
        <div className="flex items-center gap-4">
          <StudentAvatar
            avatarUrl={student.avatar_url}
            alt={student.nickname || student.full_name}
            size="lg"
          />
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-0.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                {classroomLabel} {termLabel ? `• ${termLabel}` : ""}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-3 py-0.5 text-xs font-semibold text-amber-800 dark:text-amber-300">
                <Award className="h-3.5 w-3.5" aria-hidden="true" />
                Lv.{levelInfo.level} • {student.exp_points.toLocaleString("th-TH")} EXP
              </span>
            </div>
            <h1 className="mt-2 font-heading text-2xl font-bold text-foreground sm:text-3xl">
              สวัสดี, {student.nickname || student.full_name}
            </h1>
            <p className="mt-0.5 text-sm text-muted">
              {student.full_name} • รหัสนักเรียน {student.student_code}
            </p>
          </div>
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

      {/* Student Portal Tabs */}
      <nav
        aria-label="แท็บการเรียนรู้และ Gamification"
        className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-border bg-surface p-2 shadow-xs"
      >
        {navItems.map(({ href, label, icon: Icon }) => {
          const isActive = pathname === href;
          return (
            <Link
              key={href}
              href={href}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors sm:text-sm ${
                isActive
                  ? "bg-accent text-white shadow-xs"
                  : "text-muted hover:bg-surface-muted hover:text-foreground"
              }`}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              {label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
