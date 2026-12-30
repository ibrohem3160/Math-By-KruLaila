"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Award,
  Bot,
  ClipboardCheck,
  Compass,
  ExternalLink,
  FileText,
  Globe,
  Headphones,
  Play,
  Sparkles,
  Tag,
  Video,
} from "lucide-react";
import {
  formatSubjectType,
  getAudioEmbedInfo,
  toSafeGraphEmbedUrl,
  toSafeHttpUrl,
  type LessonRecord,
} from "@/lib/curriculum";
import { YouTubeCheckpointPlayer } from "./YouTubeCheckpointPlayer";
import type { StudentSessionSummary } from "@/lib/exam-server";

interface LessonViewClientProps {
  lesson: LessonRecord;
  viewerRole: "student" | "admin";
  initialExpPoints: number;
  isCrossGradeMode: boolean;
  examSessions?: StudentSessionSummary[];
}

export function LessonViewClient({
  lesson,
  viewerRole,
  initialExpPoints,
  isCrossGradeMode,
  examSessions = [],
}: LessonViewClientProps) {
  const [expPoints, setExpPoints] = useState(initialExpPoints);
  const [activeVideoUrl, setActiveVideoUrl] = useState<string | null>(
    lesson.youtube_url
  );
  const [activeVideoLabel, setActiveVideoLabel] = useState("วิดีโอหลักประจำบท");

  const graphEmbedUrl = toSafeGraphEmbedUrl(lesson.desmos_url);
  const drivePdfUrl = toSafeHttpUrl(lesson.drive_pdf_url);
  const audioInfo = getAudioEmbedInfo(lesson.notebooklm_audio_url);
  const gemTutorUrl = toSafeHttpUrl(lesson.gem_tutor_url);

  const backHref =
    viewerRole === "admin"
      ? "/admin/curriculum"
      : isCrossGradeMode
        ? "/library"
        : "/dashboard";

  const backLabel =
    viewerRole === "admin"
      ? "กลับหน้าจัดการหลักสูตร (Admin)"
      : isCrossGradeMode
        ? "กลับคลังทบทวน ม.1–ม.6"
        : "กลับห้องเรียนของฉัน";

  const isPrimaryVideo = activeVideoUrl === lesson.youtube_url;

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6 sm:py-10">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href={backHref}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-accent hover:underline"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          {backLabel}
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          {viewerRole === "student" ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 px-3 py-1 text-xs font-semibold text-amber-800 dark:text-amber-300">
              <Award className="h-3.5 w-3.5" aria-hidden="true" />
              {expPoints.toLocaleString("th-TH")} EXP
            </span>
          ) : (
            <span className="rounded-full bg-accent-soft px-3 py-1 text-xs font-semibold text-accent">
              โหมดพรีวิวคุณครู
            </span>
          )}

          {isCrossGradeMode ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-500/30 bg-sky-500/10 px-3 py-1 text-xs font-semibold text-sky-800 dark:text-sky-200">
              <Globe className="h-3.5 w-3.5" aria-hidden="true" />
              โหมดทบทวนข้ามชั้น (ไม่นับคะแนน ปพ.5)
            </span>
          ) : null}
        </div>
      </div>

      {/* Lesson Header Card */}
      <section className="rounded-2xl border border-border bg-surface p-5 shadow-xs sm:p-6">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {lesson.subject ? (
            <>
              <span className="rounded-md bg-accent px-2.5 py-0.5 font-bold text-white">
                ม.{lesson.subject.grade_level}
              </span>
              <span className="rounded-md bg-surface-muted px-2.5 py-0.5 font-mono font-semibold text-foreground">
                {lesson.subject.code} • {lesson.subject.name}
              </span>
              <span className="rounded-full bg-surface-muted px-2.5 py-0.5 text-muted">
                {formatSubjectType(lesson.subject.subject_type)}
              </span>
            </>
          ) : null}
          <span className="rounded-md bg-surface-muted px-2.5 py-0.5 font-semibold text-foreground">
            บทที่ {lesson.chapter_no}
          </span>
        </div>

        <h1 className="mt-3 font-heading text-2xl font-bold text-foreground sm:text-3xl">
          {lesson.title}
        </h1>

        {lesson.indicator ? (
          <div className="mt-3 flex items-start gap-2 rounded-xl border border-border bg-background p-3 text-xs sm:text-sm">
            <Tag className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
            <div>
              <span className="font-semibold text-accent">
                ตัวชี้วัด สพฐ. {lesson.indicator.indicator_code}
              </span>
              {lesson.indicator.description ? (
                <p className="mt-0.5 leading-relaxed text-muted">
                  {lesson.indicator.description}
                </p>
              ) : null}
            </div>
          </div>
        ) : null}
      </section>

      {/* Main Content Grid */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left 8 cols: YouTube Player + Extra Videos + Desmos/GeoGebra */}
        <div className="space-y-6 lg:col-span-8">
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-muted">
              <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
                <Video className="h-4 w-4 text-red-500" aria-hidden="true" />
                กำลังรับชม: {activeVideoLabel}
              </span>
              {!isPrimaryVideo && lesson.youtube_url ? (
                <button
                  type="button"
                  onClick={() => {
                    setActiveVideoUrl(lesson.youtube_url);
                    setActiveVideoLabel("วิดีโอหลักประจำบท");
                  }}
                  className="font-semibold text-accent hover:underline cursor-pointer"
                >
                  กลับไปวิดีโอหลัก
                </button>
              ) : null}
            </div>

            <YouTubeCheckpointPlayer
              lessonId={lesson.id}
              youtubeUrl={activeVideoUrl}
              checkpoints={isPrimaryVideo ? lesson.checkpoints_json : []}
              isStudent={viewerRole === "student"}
              onExpUpdated={(nextTotal) => setExpPoints(nextTotal)}
            />
          </div>

          {/* Extra Videos */}
          {lesson.extra_videos_json.length > 0 ? (
            <section className="rounded-2xl border border-border bg-surface p-5 shadow-xs">
              <h2 className="flex items-center gap-2 font-heading text-base font-semibold text-foreground">
                <Play className="h-4 w-4 text-accent" aria-hidden="true" />
                คลิปเสริมที่เกี่ยวข้อง ({lesson.extra_videos_json.length})
              </h2>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {lesson.youtube_url ? (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveVideoUrl(lesson.youtube_url);
                      setActiveVideoLabel("วิดีโอหลักประจำบท");
                    }}
                    className={`flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-left text-xs font-semibold transition-colors cursor-pointer ${
                      isPrimaryVideo
                        ? "border-accent bg-accent-soft text-accent"
                        : "border-border bg-background text-foreground hover:bg-surface-muted"
                    }`}
                  >
                    <Play className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">วิดีโอหลักประจำบท</span>
                  </button>
                ) : null}

                {lesson.extra_videos_json.map((vid, idx) => {
                  const isCurrent = activeVideoUrl === vid.url;
                  return (
                    <button
                      key={`${vid.url}-${idx}`}
                      type="button"
                      onClick={() => {
                        setActiveVideoUrl(vid.url);
                        setActiveVideoLabel(vid.title);
                      }}
                      className={`flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-left text-xs font-semibold transition-colors cursor-pointer ${
                        isCurrent
                          ? "border-accent bg-accent-soft text-accent"
                          : "border-border bg-background text-foreground hover:bg-surface-muted"
                      }`}
                    >
                      <Play className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{vid.title}</span>
                    </button>
                  );
                })}
              </div>
            </section>
          ) : null}

          {/* Desmos / GeoGebra Interactive Iframe */}
          {graphEmbedUrl ? (
            <section className="rounded-2xl border border-border bg-surface p-5 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 font-heading text-base font-semibold text-foreground">
                  <Compass
                    className="h-5 w-5 text-emerald-500"
                    aria-hidden="true"
                  />
                  กราฟ / เรขาคณิตโต้ตอบได้ (Desmos / GeoGebra)
                </h2>
                <a
                  href={graphEmbedUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline"
                >
                  เปิดเต็มหน้าจอ
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              </div>

              <div className="mt-3 overflow-hidden rounded-xl border border-border bg-background">
                <iframe
                  src={graphEmbedUrl}
                  title={`กราฟโต้ตอบ ${lesson.title}`}
                  className="h-[420px] w-full border-0"
                  loading="lazy"
                  allowFullScreen
                />
              </div>
            </section>
          ) : null}
        </div>

        {/* Right 4 cols: Drive PDF, NotebookLM Audio, Gemini Gem Tutor, ปพ.5 Exam */}
        <aside className="space-y-4 lg:col-span-4">
          {/* Gemini Gem AI Tutor */}
          <section className="rounded-2xl border-2 border-accent/30 bg-surface p-5 shadow-xs">
            <div className="flex items-center gap-2">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent-soft text-accent">
                <Bot className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <h2 className="font-heading text-base font-bold text-foreground">
                  ถามติวเตอร์ AI ประจำบท
                </h2>
                <p className="text-xs text-muted">Gemini Gem ใบ้วิธีคิดทีละขั้น</p>
              </div>
            </div>

            <p className="mt-3 text-xs leading-relaxed text-muted">
              ติดโจทย์ตรงไหนสามารถถามติวเตอร์ AI ที่ครูลัยลาตั้งค่าไว้ได้
              ระบบจะช่วยไกด์แนวคิดทีละขั้นโดยไม่เฉลยคำตอบตรง ๆ
            </p>

            {gemTutorUrl ? (
              <a
                href={gemTutorUrl}
                target="_blank"
                rel="noreferrer"
                className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-accent-hover"
              >
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                เปิดติวเตอร์ AI ประจำบท
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            ) : (
              <div className="mt-4 rounded-xl border border-dashed border-border bg-background p-3 text-center text-xs text-muted">
                ยังไม่ได้แนบลิงก์ Gemini Gem สำหรับบทนี้
              </div>
            )}
          </section>

          {/* Google Drive PDF / Slides */}
          <section className="rounded-2xl border border-border bg-surface p-5 shadow-xs">
            <h2 className="flex items-center gap-2 font-heading text-base font-semibold text-foreground">
              <FileText className="h-4 w-4 text-sky-500" aria-hidden="true" />
              ชีทสรุป PDF / สไลด์ประกอบการสอน
            </h2>
            {drivePdfUrl ? (
              <a
                href={drivePdfUrl}
                target="_blank"
                rel="noreferrer"
                className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-border bg-background px-4 py-2.5 text-sm font-semibold text-foreground transition-colors hover:border-accent hover:text-accent"
              >
                <FileText className="h-4 w-4 text-sky-500" aria-hidden="true" />
                ดาวน์โหลด / เปิดชีทสรุป (Google Drive)
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            ) : (
              <p className="mt-2 text-xs text-muted">
                ยังไม่ได้แนบไฟล์ชีทสรุปสำหรับบทเรียนนี้
              </p>
            )}
          </section>

          {/* NotebookLM Audio Overview */}
          <section className="rounded-2xl border border-border bg-surface p-5 shadow-xs">
            <h2 className="flex items-center gap-2 font-heading text-base font-semibold text-foreground">
              <Headphones
                className="h-4 w-4 text-purple-500"
                aria-hidden="true"
              />
              เสียงสรุปบทเรียน (NotebookLM Audio)
            </h2>

            {audioInfo ? (
              <div className="mt-3 space-y-3">
                {audioInfo.kind === "audio" && audioInfo.embedUrl ? (
                  <audio
                    controls
                    preload="none"
                    src={audioInfo.embedUrl}
                    className="w-full"
                  >
                    เบราว์เซอร์ของคุณไม่รองรับการเล่นไฟล์เสียง
                  </audio>
                ) : audioInfo.kind === "iframe" && audioInfo.embedUrl ? (
                  <iframe
                    src={audioInfo.embedUrl}
                    title={`เสียงสรุป ${lesson.title}`}
                    className="h-24 w-full rounded-xl border border-border"
                    allow="autoplay"
                  />
                ) : null}

                <a
                  href={audioInfo.safeUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-border bg-background px-4 py-2 text-xs font-semibold text-foreground transition-colors hover:border-purple-500 hover:text-purple-600 dark:hover:text-purple-300"
                >
                  <Headphones className="h-3.5 w-3.5 text-purple-500" />
                  เปิดฟังไฟล์เสียง NotebookLM ในหน้าต่างใหม่
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            ) : (
              <p className="mt-2 text-xs text-muted">
                ยังไม่ได้แนบไฟล์เสียงสรุปสำหรับบทเรียนนี้
              </p>
            )}
          </section>

          {/* ปพ.5 Exam Card — ซ่อนอัตโนมัติในโหมดทบทวนข้ามชั้น */}
          {!isCrossGradeMode ? (
            <section className="rounded-2xl border border-emerald-500/30 bg-surface p-5 shadow-xs">
              <h2 className="flex items-center gap-2 font-heading text-base font-semibold text-foreground">
                <ClipboardCheck
                  className="h-4 w-4 text-emerald-500"
                  aria-hidden="true"
                />
                แบบทดสอบ Pre-test / Post-test (ปพ.5)
              </h2>

              {examSessions.length > 0 ? (
                <div className="mt-3 space-y-2.5">
                  {examSessions.map((sess) => (
                    <div
                      key={sess.session_id}
                      className="rounded-xl border border-border bg-background p-3"
                    >
                      <p className="text-xs font-bold text-foreground">
                        [{sess.exam_type === "post" ? "Post-test" : "Pre-test"}]{" "}
                        {sess.exam_title}
                      </p>
                      <p className="mt-0.5 text-[11px] text-muted">
                        {sess.questions_count} ข้อ • {sess.time_limit_min} นาที
                        {sess.attempts_count > 0
                          ? ` • สูงสุด ${sess.best_score} คะแนน`
                          : ""}
                      </p>
                      <Link
                        href={`/exams/${sess.session_id}`}
                        className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                      >
                        {sess.has_in_progress
                          ? "ทำข้อสอบต่อ"
                          : sess.attempts_count > 0
                            ? "ดูผลสอบ / สอบซ่อม"
                            : "เข้าห้องสอบ"}
                      </Link>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-2 text-xs leading-relaxed text-muted">
                  ขณะนี้ยังไม่มีรอบการสอบที่เปิดสำหรับบทเรียนนี้ในห้องของคุณ
                  รอคุณครูลัยลาเปิดห้องสอบพร้อมรหัส 4 หลัก
                </p>
              )}
            </section>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
