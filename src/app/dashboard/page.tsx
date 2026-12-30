import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import {
  ArrowRight,
  BookOpen,
  Bot,
  ClipboardCheck,
  Compass,
  FileText,
  Headphones,
  ListChecks,
  Video,
} from "lucide-react";
import { getVerifiedStudentSession } from "@/lib/auth/student";
import {
  getCrossGradeLibraryEnabled,
  getSubjectsWithPublishedLessons,
} from "@/lib/curriculum-server";
import { formatSubjectType } from "@/lib/curriculum";
import { StudentShellHeader } from "@/components/student/StudentShellHeader";

export const metadata: Metadata = {
  title: "ห้องเรียนของฉัน",
  description:
    "รายวิชาและบทเรียนคณิตศาสตร์ประจำระดับชั้นของนักเรียน คณิตศาสตร์ Byครูลัยลา",
};

async function DashboardContent() {
  await connection();
  const session = await getVerifiedStudentSession();

  if (session.status === "session_replaced") {
    redirect("/login?reason=session_replaced");
  }
  if (session.status !== "authenticated") {
    redirect("/login");
  }

  const student = session.student;
  const gradeLevel = student.classroom?.grade_level;

  const [crossGradeEnabled, subjects] = await Promise.all([
    getCrossGradeLibraryEnabled(),
    gradeLevel
      ? getSubjectsWithPublishedLessons({ gradeLevel })
      : Promise.resolve([]),
  ]);

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6 sm:py-10">
      <StudentShellHeader
        student={student}
        crossGradeLibraryEnabled={crossGradeEnabled}
      />

      <section className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-heading text-xl font-bold text-foreground">
              รายวิชาประจำชั้น{" "}
              {gradeLevel ? `ม.${gradeLevel}` : "ของคุณ"}
            </h2>
            <p className="text-sm text-muted">
              แสดงเฉพาะรายวิชาพื้นฐาน/เพิ่มเติม และบทเรียนที่ผูกกับระดับชั้นของคุณ
              (นับคะแนนเก็บเข้า ปพ.5)
            </p>
          </div>
        </div>

        {subjects.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-surface p-10 text-center">
            <BookOpen
              className="mx-auto h-10 w-10 text-muted"
              aria-hidden="true"
            />
            <h3 className="mt-3 font-heading text-lg font-semibold text-foreground">
              ยังไม่มีบทเรียนสำหรับชั้น ม.{gradeLevel ?? "-"} ในขณะนี้
            </h3>
            <p className="mt-1 text-sm text-muted">
              คุณครูกำลังเตรียมเนื้อหาบทเรียน สามารถติดตามได้เร็ว ๆ นี้
              {crossGradeEnabled
                ? " หรือลองเปิดดูเนื้อหาทบทวนในแท็บ คลังทบทวน ม.1–ม.6"
                : ""}
            </p>
          </div>
        ) : (
          <div className="space-y-8">
            {subjects.map((subject) => (
              <div
                key={subject.id}
                className="rounded-2xl border border-border bg-surface p-5 shadow-xs sm:p-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-md bg-accent-soft px-2.5 py-0.5 font-mono text-xs font-bold text-accent">
                        {subject.code}
                      </span>
                      <span className="rounded-full bg-surface-muted px-2.5 py-0.5 text-xs font-medium text-muted">
                        {formatSubjectType(subject.subject_type)} • ม.
                        {subject.grade_level}
                      </span>
                    </div>
                    <h3 className="mt-2 font-heading text-lg font-bold text-foreground sm:text-xl">
                      {subject.name}
                    </h3>
                  </div>

                  <span className="text-xs font-medium text-muted">
                    ทั้งหมด {subject.lessons.length} บทเรียน
                  </span>
                </div>

                {subject.lessons.length === 0 ? (
                  <p className="mt-4 text-sm text-muted">
                    ยังไม่มีบทเรียนที่เผยแพร่ในรายวิชานี้
                  </p>
                ) : (
                  <div className="mt-4 grid gap-4 md:grid-cols-2">
                    {subject.lessons.map((lesson) => (
                      <article
                        key={lesson.id}
                        className="flex flex-col justify-between rounded-xl border border-border bg-background p-4 transition-colors hover:border-accent/50"
                      >
                        <div>
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                            <span className="rounded-md bg-surface-muted px-2 py-0.5 font-semibold text-foreground">
                              บทที่ {lesson.chapter_no}
                            </span>
                            {lesson.indicator ? (
                              <span className="rounded-md bg-accent-soft px-2 py-0.5 font-semibold text-accent">
                                {lesson.indicator.indicator_code}
                              </span>
                            ) : null}
                          </div>

                          <h4 className="mt-2.5 font-heading text-base font-semibold text-foreground">
                            {lesson.title}
                          </h4>

                          {lesson.indicator?.description ? (
                            <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted">
                              {lesson.indicator.description}
                            </p>
                          ) : null}

                          {/* Media availability badges */}
                          <div className="mt-3 flex flex-wrap gap-1.5 text-[11px] text-muted">
                            {lesson.youtube_url ? (
                              <span className="inline-flex items-center gap-1 rounded-md bg-surface px-2 py-0.5 border border-border">
                                <Video className="h-3 w-3 text-red-500" />
                                วิดีโอสอน
                              </span>
                            ) : null}
                            {lesson.checkpoints_json.length > 0 ? (
                              <span className="inline-flex items-center gap-1 rounded-md bg-surface px-2 py-0.5 border border-border">
                                <ListChecks className="h-3 w-3 text-accent" />
                                {lesson.checkpoints_json.length} Checkpoints
                              </span>
                            ) : null}
                            {lesson.desmos_url ? (
                              <span className="inline-flex items-center gap-1 rounded-md bg-surface px-2 py-0.5 border border-border">
                                <Compass className="h-3 w-3 text-emerald-500" />
                                กราฟโต้ตอบ
                              </span>
                            ) : null}
                            {lesson.drive_pdf_url ? (
                              <span className="inline-flex items-center gap-1 rounded-md bg-surface px-2 py-0.5 border border-border">
                                <FileText className="h-3 w-3 text-sky-500" />
                                ชีท PDF
                              </span>
                            ) : null}
                            {lesson.notebooklm_audio_url ? (
                              <span className="inline-flex items-center gap-1 rounded-md bg-surface px-2 py-0.5 border border-border">
                                <Headphones className="h-3 w-3 text-purple-500" />
                                เสียงสรุป
                              </span>
                            ) : null}
                            {lesson.gem_tutor_url ? (
                              <span className="inline-flex items-center gap-1 rounded-md bg-surface px-2 py-0.5 border border-border">
                                <Bot className="h-3 w-3 text-amber-500" />
                                ติวเตอร์ AI
                              </span>
                            ) : null}
                          </div>
                        </div>

                        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
                          <span className="inline-flex items-center gap-1 text-xs text-muted">
                            <ClipboardCheck className="h-3.5 w-3.5 text-emerald-500" />
                            สอบ Pre/Post ปพ.5 (Sprint 3)
                          </span>

                          <Link
                            href={`/lessons/${lesson.id}`}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-accent-hover"
                          >
                            เข้าเรียนบทนี้
                            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </Link>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6">
          <div className="h-32 animate-pulse rounded-2xl border border-border bg-surface" />
          <div className="h-64 animate-pulse rounded-2xl border border-border bg-surface" />
        </div>
      }
    >
      <DashboardContent />
    </Suspense>
  );
}
