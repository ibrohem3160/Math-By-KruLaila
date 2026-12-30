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
import { getClassroomExamSessionsForStudent } from "@/lib/exam-server";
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

  const [crossGradeEnabled, subjects, examSessions] = await Promise.all([
    getCrossGradeLibraryEnabled(),
    gradeLevel
      ? getSubjectsWithPublishedLessons({ gradeLevel })
      : Promise.resolve([]),
    getClassroomExamSessionsForStudent(student),
  ]);

  const sessionsByLesson = new Map<string, typeof examSessions>();
  for (const s of examSessions) {
    const list = sessionsByLesson.get(s.lesson_id) ?? [];
    list.push(s);
    sessionsByLesson.set(s.lesson_id, list);
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6 sm:py-10">
      <StudentShellHeader
        student={student}
        crossGradeLibraryEnabled={crossGradeEnabled}
      />

      {/* Open / Active Classroom Exams */}
      {examSessions.length > 0 ? (
        <section className="rounded-2xl border-2 border-emerald-500/30 bg-surface p-5 shadow-xs sm:p-6">
          <div className="flex items-center gap-2">
            <ClipboardCheck className="h-5 w-5 text-emerald-500" />
            <h2 className="font-heading text-lg font-bold text-foreground">
              ห้องสอบที่เปิดให้ห้องเรียนของคุณ ({examSessions.length} รายการ)
            </h2>
          </div>

          <div className="mt-4 grid gap-3 md:grid-cols-2">
            {examSessions.map((sess) => (
              <div
                key={sess.session_id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-background p-4"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span
                      className={`rounded-md px-2 py-0.5 font-bold uppercase ${
                        sess.exam_type === "post"
                          ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                          : "bg-sky-500/15 text-sky-700 dark:text-sky-300"
                      }`}
                    >
                      {sess.exam_type === "post" ? "Post-test" : "Pre-test"}
                    </span>
                    {sess.is_open ? (
                      <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 font-semibold text-emerald-700 dark:text-emerald-300">
                        กำลังเปิดสอบ
                      </span>
                    ) : (
                      <span className="rounded-full bg-surface-muted px-2 py-0.5 text-muted">
                        ปิดรับคำตอบแล้ว
                      </span>
                    )}
                    {sess.reveal_answers ? (
                      <span className="rounded-full bg-accent-soft px-2 py-0.5 font-semibold text-accent">
                        เปิดเฉลยแล้ว
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-1.5 font-heading text-sm font-bold text-foreground">
                    {sess.exam_title}
                  </p>
                  <p className="mt-0.5 text-xs text-muted">
                    {sess.questions_count} ข้อ • {sess.time_limit_min} นาที
                    {sess.attempts_count > 0
                      ? ` • คะแนนสูงสุด: ${sess.best_score}`
                      : ""}
                  </p>
                </div>

                <Link
                  href={`/exams/${sess.session_id}`}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  {sess.has_in_progress
                    ? "ทำข้อสอบต่อ"
                    : sess.attempts_count > 0
                      ? "ดูผลสอบ / เฉลย"
                      : "เข้าห้องสอบ"}
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            ))}
          </div>
        </section>
      ) : null}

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
                          {(sessionsByLesson.get(lesson.id)?.length ?? 0) > 0 ? (
                            <Link
                              href={`/exams/${sessionsByLesson.get(lesson.id)![0].session_id}`}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 hover:underline dark:text-emerald-400"
                            >
                              <ClipboardCheck className="h-3.5 w-3.5" />
                              เข้าทำข้อสอบ ปพ.5 ({sessionsByLesson.get(lesson.id)!.length})
                            </Link>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-xs text-muted">
                              <ClipboardCheck className="h-3.5 w-3.5 text-muted" />
                              ยังไม่มีห้องสอบเปิด
                            </span>
                          )}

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
