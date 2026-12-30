import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { ArrowLeft, Lock } from "lucide-react";
import { getVerifiedStudentSession } from "@/lib/auth/student";
import {
  getCrossGradeLibraryEnabled,
  getSubjectsWithPublishedLessons,
} from "@/lib/curriculum-server";
import { StudentShellHeader } from "@/components/student/StudentShellHeader";
import { CrossGradeLibraryClient } from "@/components/student/CrossGradeLibraryClient";

export const metadata: Metadata = {
  title: "คลังทบทวน ม.1–ม.6",
  description:
    "คลังทบทวนบทเรียนคณิตศาสตร์ข้ามระดับชั้น ม.1–ม.6 ดูวิดีโอ ชีทสรุป และกราฟโต้ตอบโดยไม่นับคะแนนเข้า ปพ.5",
};

async function LibraryContent() {
  await connection();
  const session = await getVerifiedStudentSession();

  if (session.status === "session_replaced") {
    redirect("/login?reason=session_replaced");
  }
  if (session.status !== "authenticated") {
    redirect("/login");
  }

  const crossGradeEnabled = await getCrossGradeLibraryEnabled();

  if (!crossGradeEnabled) {
    return (
      <div className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6 sm:py-10">
        <StudentShellHeader
          student={session.student}
          crossGradeLibraryEnabled={false}
        />

        <div className="rounded-2xl border border-amber-500/30 bg-surface p-8 text-center shadow-xs sm:p-10">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-400">
            <Lock className="h-6 w-6" aria-hidden="true" />
          </span>
          <h2 className="mt-4 font-heading text-xl font-bold text-foreground">
            คลังทบทวนข้ามระดับชั้นปิดใช้งานชั่วคราว
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-muted">
            ขณะนี้คุณครูลัยลาได้ปิดสวิตช์คลังทบทวนข้ามชั้น (Cross-Grade Library)
            นักเรียนสามารถเรียนเนื้อหาและทำแบบทดสอบในห้องเรียนของตนเองได้ตามปกติ
          </p>
          <div className="mt-6">
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-2 rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-white hover:bg-accent-hover"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              กลับไปห้องเรียนของฉัน
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const allSubjects = await getSubjectsWithPublishedLessons();

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6 sm:py-10">
      <StudentShellHeader
        student={session.student}
        crossGradeLibraryEnabled={true}
      />
      <CrossGradeLibraryClient
        subjects={allSubjects}
        ownGradeLevel={session.student.classroom?.grade_level ?? null}
      />
    </div>
  );
}

export default function CrossGradeLibraryPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6">
          <div className="h-32 animate-pulse rounded-2xl border border-border bg-surface" />
          <div className="h-64 animate-pulse rounded-2xl border border-border bg-surface" />
        </div>
      }
    >
      <LibraryContent />
    </Suspense>
  );
}
