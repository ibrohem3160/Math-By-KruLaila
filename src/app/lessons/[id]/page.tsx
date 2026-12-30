import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { ArrowLeft, Lock } from "lucide-react";
import { getVerifiedAdmin } from "@/lib/auth/admin";
import { getVerifiedStudentSession } from "@/lib/auth/student";
import {
  getCrossGradeLibraryEnabled,
  getLessonById,
} from "@/lib/curriculum-server";
import { getClassroomExamSessionsForStudent, getStudentLessonPreTestScorePct } from "@/lib/exam-server";
import { LessonViewClient } from "@/components/lesson/LessonViewClient";

export const metadata: Metadata = {
  title: "หน้าเรียนบทเรียน",
  description:
    "รับชมวิดีโอบทเรียน Interactive Video Checkpoints กราฟ Desmos ชีทสรุป PDF ไฟล์เสียง NotebookLM และติวเตอร์ AI",
};

interface LessonPageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ mode?: string }>;
}

async function LessonPageContent({ params, searchParams }: LessonPageProps) {
  await connection();

  const [{ id }, query, studentSession, admin, crossGradeEnabled] =
    await Promise.all([
      params,
      searchParams,
      getVerifiedStudentSession(),
      getVerifiedAdmin(),
      getCrossGradeLibraryEnabled(),
    ]);

  if (studentSession.status === "session_replaced" && !admin) {
    redirect("/login?reason=session_replaced");
  }

  const isStudent = studentSession.status === "authenticated";
  if (!isStudent && !admin) {
    redirect("/login");
  }

  const lesson = await getLessonById(id, {
    includeUnpublished: Boolean(admin),
  });

  if (!lesson) {
    notFound();
  }

  // ตรวจสอบสิทธิ์ข้ามชั้นสำหรับนักเรียน
  const studentGrade = isStudent
    ? studentSession.student.classroom?.grade_level ?? null
    : null;
  const lessonGrade = lesson.subject?.grade_level ?? null;
  const isDifferentGrade =
    isStudent &&
    studentGrade !== null &&
    lessonGrade !== null &&
    studentGrade !== lessonGrade;

  if (isDifferentGrade && !crossGradeEnabled) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center sm:px-6">
        <div className="rounded-2xl border border-amber-500/30 bg-surface p-8 shadow-xs">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-400">
            <Lock className="h-6 w-6" aria-hidden="true" />
          </span>
          <h1 className="mt-4 font-heading text-xl font-bold text-foreground">
            บทเรียนนี้ไม่อยู่ในระดับชั้นของคุณ
          </h1>
          <p className="mt-2 text-sm text-muted">
            ขณะนี้คุณครูปิดใช้งานคลังทบทวนข้ามระดับชั้น (Cross-Grade Library)
            จึงสามารถเข้าเรียนได้เฉพาะบทเรียนของระดับชั้น ม.{studentGrade} เท่านั้น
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

  const isCrossGradeMode =
    isStudent && (isDifferentGrade || query.mode === "library");

  const [lessonExamSessions, preTestScorePct] =
    isStudent && !isCrossGradeMode
      ? await Promise.all([
          getClassroomExamSessionsForStudent(studentSession.student, {
            lessonId: lesson.id,
          }),
          getStudentLessonPreTestScorePct(studentSession.student, lesson.id),
        ])
      : [[], null];

  return (
    <LessonViewClient
      lesson={lesson}
      viewerRole={isStudent ? "student" : "admin"}
      initialExpPoints={isStudent ? studentSession.student.exp_points : 0}
      isCrossGradeMode={isCrossGradeMode}
      examSessions={lessonExamSessions}
      preTestScorePct={preTestScorePct}
    />
  );
}

export default function LessonPage(props: LessonPageProps) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6">
          <div className="h-28 animate-pulse rounded-2xl border border-border bg-surface" />
          <div className="aspect-video w-full animate-pulse rounded-2xl border border-border bg-surface" />
        </div>
      }
    >
      <LessonPageContent {...props} />
    </Suspense>
  );
}
