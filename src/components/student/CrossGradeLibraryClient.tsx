"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Compass,
  FileText,
  Globe,
  Headphones,
  Info,
  Search,
  Video,
} from "lucide-react";
import { formatSubjectType, type SubjectType } from "@/lib/curriculum";
import type { SubjectWithLessons } from "@/lib/curriculum-server";

interface CrossGradeLibraryClientProps {
  subjects: SubjectWithLessons[];
  ownGradeLevel: number | null;
}

export function CrossGradeLibraryClient({
  subjects,
  ownGradeLevel,
}: CrossGradeLibraryClientProps) {
  const [gradeFilter, setGradeFilter] = useState<string>("all");
  const [typeFilter, setTypeFilter] = useState<"all" | SubjectType>("all");
  const [searchQuery, setSearchQuery] = useState("");

  const filteredSubjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return subjects
      .filter((s) => {
        if (gradeFilter !== "all" && s.grade_level !== Number(gradeFilter)) {
          return false;
        }
        if (typeFilter !== "all" && s.subject_type !== typeFilter) {
          return false;
        }
        return true;
      })
      .map((s) => {
        if (!q) return s;
        const subjectMatches =
          s.name.toLowerCase().includes(q) || s.code.toLowerCase().includes(q);
        const matchingLessons = s.lessons.filter(
          (l) =>
            subjectMatches ||
            l.title.toLowerCase().includes(q) ||
            (l.indicator?.indicator_code ?? "").toLowerCase().includes(q)
        );
        return { ...s, lessons: matchingLessons };
      })
      .filter((s) => s.lessons.length > 0);
  }, [subjects, gradeFilter, typeFilter, searchQuery]);

  return (
    <div className="space-y-6">
      {/* Info Banner: No ปพ.5 Grading */}
      <div className="flex items-start gap-3 rounded-2xl border border-sky-500/30 bg-sky-500/10 p-4 text-sm text-sky-900 dark:text-sky-200">
        <Info className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
        <div>
          <p className="font-semibold">
            โหมดคลังทบทวนข้ามระดับชั้น ม.1–ม.6 (ไม่นับคะแนนเข้า ปพ.5)
          </p>
          <p className="mt-0.5 text-xs opacity-90">
            คุณสามารถเปิดดูวิดีโอ ชีทสรุป PDF ไฟล์เสียง NotebookLM และกราฟโต้ตอบ
            Desmos/GeoGebra ของทุกระดับชั้นเพื่อทบทวนความรู้ได้อย่างอิสระ
            โดยระบบจะซ่อนปุ่มทำข้อสอบ ปพ.5 อัตโนมัติในโหมดนี้
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-surface p-4 shadow-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          {["all", "1", "2", "3", "4", "5", "6"].map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => setGradeFilter(g)}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                gradeFilter === g
                  ? "bg-accent text-white"
                  : "bg-surface-muted text-muted hover:text-foreground"
              }`}
            >
              {g === "all" ? "ทุกระดับชั้น" : `ม.${g}`}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={typeFilter}
            onChange={(e) =>
              setTypeFilter(e.target.value as "all" | SubjectType)
            }
            aria-label="กรองประเภทวิชา"
            className="rounded-xl border border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground"
          >
            <option value="all">พื้นฐาน + เพิ่มเติม</option>
            <option value="basic">เฉพาะรายวิชาพื้นฐาน</option>
            <option value="additional">เฉพาะรายวิชาเพิ่มเติม</option>
          </select>

          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-muted"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ค้นหาชื่อบท หรือรหัสตัวชี้วัด..."
              className="w-56 rounded-xl border border-border bg-background py-1.5 pr-3 pl-8 text-xs text-foreground focus:border-accent focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* Results */}
      {filteredSubjects.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-surface p-10 text-center">
          <Globe className="mx-auto h-10 w-10 text-muted" aria-hidden="true" />
          <h3 className="mt-3 font-heading text-lg font-semibold text-foreground">
            ไม่พบบทเรียนที่ตรงกับตัวกรอง
          </h3>
          <p className="mt-1 text-sm text-muted">
            ลองเปลี่ยนระดับชั้นหรือคำค้นหาเพื่อสำรวจบทเรียนอื่น ๆ
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {filteredSubjects.map((subject) => (
            <section
              key={subject.id}
              className="rounded-2xl border border-border bg-surface p-5 shadow-xs sm:p-6"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-md bg-accent px-2.5 py-0.5 text-xs font-bold text-white">
                    ม.{subject.grade_level}
                  </span>
                  <span className="font-mono text-xs font-semibold text-accent">
                    {subject.code}
                  </span>
                  <h2 className="font-heading text-base font-bold text-foreground sm:text-lg">
                    {subject.name}
                  </h2>
                  <span className="rounded-full bg-surface-muted px-2.5 py-0.5 text-[11px] text-muted">
                    {formatSubjectType(subject.subject_type)}
                  </span>
                  {ownGradeLevel === subject.grade_level ? (
                    <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                      ระดับชั้นของคุณ
                    </span>
                  ) : null}
                </div>
              </div>

              <div className="mt-4 grid gap-3.5 md:grid-cols-2 lg:grid-cols-3">
                {subject.lessons.map((lesson) => (
                  <article
                    key={lesson.id}
                    className="flex flex-col justify-between rounded-xl border border-border bg-background p-4 transition-colors hover:border-accent/50"
                  >
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px]">
                        <span className="rounded bg-surface-muted px-2 py-0.5 font-semibold text-foreground">
                          บทที่ {lesson.chapter_no}
                        </span>
                        {lesson.indicator ? (
                          <span className="rounded bg-accent-soft px-2 py-0.5 font-medium text-accent">
                            {lesson.indicator.indicator_code}
                          </span>
                        ) : null}
                      </div>

                      <h3 className="mt-2 font-heading text-sm font-semibold text-foreground">
                        {lesson.title}
                      </h3>

                      <div className="mt-2.5 flex flex-wrap gap-1.5 text-[11px] text-muted">
                        {lesson.youtube_url ? (
                          <span className="inline-flex items-center gap-1 rounded bg-surface px-1.5 py-0.5 border border-border">
                            <Video className="h-3 w-3 text-red-500" />
                            วิดีโอ
                          </span>
                        ) : null}
                        {lesson.desmos_url ? (
                          <span className="inline-flex items-center gap-1 rounded bg-surface px-1.5 py-0.5 border border-border">
                            <Compass className="h-3 w-3 text-emerald-500" />
                            กราฟ
                          </span>
                        ) : null}
                        {lesson.drive_pdf_url ? (
                          <span className="inline-flex items-center gap-1 rounded bg-surface px-1.5 py-0.5 border border-border">
                            <FileText className="h-3 w-3 text-sky-500" />
                            PDF
                          </span>
                        ) : null}
                        {lesson.notebooklm_audio_url ? (
                          <span className="inline-flex items-center gap-1 rounded bg-surface px-1.5 py-0.5 border border-border">
                            <Headphones className="h-3 w-3 text-purple-500" />
                            Audio
                          </span>
                        ) : null}
                      </div>
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-border pt-3">
                      <span className="inline-flex items-center gap-1 text-[11px] text-muted">
                        <BookOpen className="h-3 w-3" />
                        ทบทวนอิสระ
                      </span>
                      <Link
                        href={`/lessons/${lesson.id}?mode=library`}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline"
                      >
                        เปิดดูสื่อการสอน
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
