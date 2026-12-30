"use client";

import { useEffect, useState } from "react";
import {
  CheckCircle2,
  Dices,
  Dumbbell,
  Loader2,
  Send,
  XCircle,
} from "lucide-react";
import { MathRenderer } from "@/components/MathRenderer";
import {
  DIFFICULTY_META,
  type DifficultyLevel,
} from "@/lib/difficulty";
import type {
  GradedAnswerReview,
  RenderedParamsRecord,
  RenderedQuestionForStudent,
  StudentResponseJson,
} from "@/lib/exam-engine";

interface PracticeQuestion extends RenderedQuestionForStudent {
  difficulty_level: DifficultyLevel;
  rendered_params: RenderedParamsRecord;
}

interface PracticeCounts {
  all: number;
  level_1: number;
  level_2: number;
  level_3: number;
}

interface LessonPracticePanelProps {
  lessonId: string;
  recommendedLevel: DifficultyLevel | null;
}

export function LessonPracticePanel({
  lessonId,
  recommendedLevel,
}: LessonPracticePanelProps) {
  const [selectedLevel, setSelectedLevel] = useState<"all" | "1" | "2" | "3">(
    recommendedLevel ? String(recommendedLevel) as "1" | "2" | "3" : "all"
  );
  const [seed, setSeed] = useState(1);
  const [questions, setQuestions] = useState<PracticeQuestion[]>([]);
  const [counts, setCounts] = useState<PracticeCounts>({
    all: 0,
    level_1: 0,
    level_2: 0,
    level_3: 0,
  });
  const [loadingKey, setLoadingKey] = useState<string>("");
  const [responses, setResponses] = useState<Record<string, StudentResponseJson>>({});
  const [reviews, setReviews] = useState<Record<string, GradedAnswerReview>>({});
  const [checkingId, setCheckingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const requestKey = `${lessonId}:${selectedLevel}:${seed}`;
  const isLoading = loadingKey !== requestKey;

  useEffect(() => {
    let active = true;
    const key = `${lessonId}:${selectedLevel}:${seed}`;

    fetch(
      `/api/student/practice/${encodeURIComponent(lessonId)}?level=${encodeURIComponent(selectedLevel)}&seed=${seed}`,
      { cache: "no-store" }
    )
      .then((res) => res.json().then((data) => ({ ok: res.ok, data })))
      .then(({ ok, data }) => {
        if (!active) return;
        const payload = data as {
          questions?: PracticeQuestion[];
          counts?: PracticeCounts;
          error?: string;
        };
        if (!ok) {
          setErrorMsg(payload.error ?? "โหลดโจทย์ฝึกหัดไม่สำเร็จ");
          setQuestions([]);
          return;
        }
        setErrorMsg(null);
        setQuestions(payload.questions ?? []);
        if (payload.counts) setCounts(payload.counts);
        setResponses({});
        setReviews({});
      })
      .catch(() => {
        if (active) setErrorMsg("ไม่สามารถเชื่อมต่อเพื่อโหลดโจทย์ฝึกหัดได้");
      })
      .finally(() => {
        if (active) setLoadingKey(key);
      });

    return () => {
      active = false;
    };
  }, [lessonId, selectedLevel, seed]);

  async function handleCheck(q: PracticeQuestion) {
    setCheckingId(q.question_id);
    setErrorMsg(null);
    try {
      const res = await fetch(
        `/api/student/practice/${encodeURIComponent(lessonId)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            question_id: q.question_id,
            rendered_params: q.rendered_params,
            response: responses[q.question_id] ?? {},
          }),
        }
      );
      const data = (await res.json()) as {
        review?: GradedAnswerReview;
        error?: string;
      };
      if (!res.ok || !data.review) {
        setErrorMsg(data.error ?? "ตรวจคำตอบไม่สำเร็จ");
        return;
      }
      setReviews((prev) => ({ ...prev, [q.question_id]: data.review! }));
    } catch {
      setErrorMsg("เชื่อมต่อเพื่อตรวจคำตอบไม่สำเร็จ");
    } finally {
      setCheckingId(null);
    }
  }

  return (
    <section className="rounded-2xl border border-border bg-surface p-5 shadow-xs sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 font-heading text-base font-bold text-foreground sm:text-lg">
            <Dumbbell className="h-5 w-5 text-accent" aria-hidden="true" />
            โหมดฝึกหัด / ทบทวนตามระดับความยาก
          </h2>
          <p className="mt-1 text-xs text-muted">
            ฝึกทำโจทย์ได้ไม่จำกัดรอบ (ไม่นับคะแนนเข้า ปพ.5) กดสุ่มตัวเลขใหม่เพื่อฝึกซ้ำได้เลย
          </p>
        </div>

        <button
          type="button"
          onClick={() => setSeed((s) => s + 1)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold text-foreground transition-colors hover:bg-surface-muted cursor-pointer"
        >
          <Dices className="h-4 w-4 text-accent" aria-hidden="true" />
          สุ่มตัวเลขใหม่
        </button>
      </div>

      {/* Difficulty Filter Chips */}
      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setSelectedLevel("all")}
          className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
            selectedLevel === "all"
              ? "border-accent bg-accent text-white"
              : "border-border bg-background text-muted hover:text-foreground"
          }`}
        >
          ทั้งหมด ({counts.all})
        </button>

        {([1, 2, 3] as DifficultyLevel[]).map((lvl) => {
          const meta = DIFFICULTY_META[lvl];
          const count =
            lvl === 1
              ? counts.level_1
              : lvl === 2
                ? counts.level_2
                : counts.level_3;
          const active = selectedLevel === String(lvl);
          return (
            <button
              key={lvl}
              type="button"
              onClick={() => setSelectedLevel(String(lvl) as "1" | "2" | "3")}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                active
                  ? meta.activeButtonClass
                  : "border-border bg-background text-foreground hover:bg-surface-muted"
              }`}
            >
              <span>
                L{lvl} {meta.shortLabel} ({count})
              </span>
              {recommendedLevel === lvl ? (
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                    active
                      ? "bg-white/25 text-white"
                      : "bg-accent-soft text-accent"
                  }`}
                >
                  แนะนำ
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      {errorMsg ? (
        <div className="mt-4 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-700 dark:text-rose-200">
          {errorMsg}
        </div>
      ) : null}

      <div className="mt-4 space-y-4">
        {isLoading ? (
          <div className="flex items-center justify-center gap-2 rounded-xl border border-border bg-background py-10 text-xs text-muted">
            <Loader2 className="h-4 w-4 animate-spin text-accent" />
            กำลังโหลดโจทย์ฝึกหัด...
          </div>
        ) : questions.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border bg-background p-6 text-center text-xs text-muted">
            {counts.all === 0
              ? "ยังไม่มีโจทย์ฝึกหัดแบบตรวจอัตโนมัติในบทเรียนนี้"
              : `ยังไม่มีโจทย์ระดับ ${selectedLevel} ในบทนี้ ลองกดเลือก "ทั้งหมด" หรือระดับอื่นครับ`}
          </div>
        ) : (
          questions.map((q, idx) => {
            const meta = DIFFICULTY_META[q.difficulty_level];
            const resObj = responses[q.question_id] ?? {};
            const rev = reviews[q.question_id];

            return (
              <div
                key={`${q.question_id}-${seed}`}
                className="rounded-xl border border-border bg-background p-4 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md bg-surface-muted px-2 py-0.5 text-xs font-bold text-foreground">
                      ข้อ {idx + 1}
                    </span>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${meta.badgeClass}`}
                    >
                      {meta.label}
                    </span>
                  </div>
                  <span className="text-[11px] text-muted">
                    {q.points} คะแนน
                  </span>
                </div>

                <div className="text-sm leading-relaxed text-foreground">
                  <MathRenderer content={q.prompt_latex} />
                </div>

                {/* MC */}
                {q.q_type === "mc" ? (
                  <div className="grid gap-2 sm:grid-cols-2">
                    {q.choices.map((c) => {
                      const picked = resObj.choice_id === c.id;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() =>
                            setResponses((prev) => ({
                              ...prev,
                              [q.question_id]: { choice_id: c.id },
                            }))
                          }
                          className={`rounded-xl border px-3 py-2 text-left text-sm transition-colors cursor-pointer ${
                            picked
                              ? "border-accent bg-accent-soft text-accent font-semibold"
                              : "border-border bg-surface text-foreground hover:bg-surface-muted"
                          }`}
                        >
                          <MathRenderer content={c.label_latex} />
                        </button>
                      );
                    })}
                  </div>
                ) : null}

                {/* Fill */}
                {q.q_type === "fill" ? (
                  <input
                    type="text"
                    value={resObj.text ?? ""}
                    onChange={(e) =>
                      setResponses((prev) => ({
                        ...prev,
                        [q.question_id]: { text: e.target.value },
                      }))
                    }
                    placeholder="พิมพ์คำตอบ เช่น 12 หรือ 3/4"
                    className="w-full max-w-xs rounded-xl border border-border bg-surface px-3 py-2 text-sm text-foreground focus:border-accent focus:outline-none"
                  />
                ) : null}

                {/* Step */}
                {q.q_type === "step" ? (
                  <div className="space-y-2">
                    {q.steps.map((s) => (
                      <div
                        key={s.id}
                        className="flex flex-col gap-1.5 sm:flex-row sm:items-center"
                      >
                        <label className="text-xs text-muted sm:min-w-[220px]">
                          <MathRenderer content={s.label_latex} />
                        </label>
                        <input
                          type="text"
                          value={resObj.steps?.[s.id] ?? ""}
                          onChange={(e) =>
                            setResponses((prev) => ({
                              ...prev,
                              [q.question_id]: {
                                steps: {
                                  ...(prev[q.question_id]?.steps ?? {}),
                                  [s.id]: e.target.value,
                                },
                              },
                            }))
                          }
                          placeholder="กรอกคำตอบ"
                          className="w-full max-w-[180px] rounded-xl border border-border bg-surface px-3 py-1.5 text-sm text-foreground focus:border-accent focus:outline-none"
                        />
                      </div>
                    ))}
                  </div>
                ) : null}

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="button"
                    disabled={checkingId === q.question_id}
                    onClick={() => handleCheck(q)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-accent px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-accent-hover disabled:opacity-60 cursor-pointer"
                  >
                    {checkingId === q.question_id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Send className="h-3.5 w-3.5" />
                    )}
                    ตรวจคำตอบ
                  </button>

                  {rev ? (
                    <span
                      className={`inline-flex items-center gap-1 text-xs font-semibold ${
                        rev.is_correct
                          ? "text-emerald-600 dark:text-emerald-400"
                          : "text-rose-600 dark:text-rose-400"
                      }`}
                    >
                      {rev.is_correct ? (
                        <CheckCircle2 className="h-4 w-4" />
                      ) : (
                        <XCircle className="h-4 w-4" />
                      )}
                      {rev.is_correct
                        ? `ถูกต้อง! (${rev.earned_score}/${rev.max_points})`
                        : `ยังไม่ตรง (${rev.earned_score}/${rev.max_points})`}
                    </span>
                  ) : null}
                </div>

                {rev ? (
                  <div className="rounded-xl border border-border bg-surface p-3 text-xs space-y-1">
                    <div className="text-foreground">
                      <span className="font-semibold">คำตอบที่ถูกต้อง: </span>
                      <MathRenderer content={rev.correct_display} />
                    </div>
                    {rev.explanation_latex ? (
                      <div className="text-muted">
                        <span className="font-semibold text-foreground">
                          เฉลยละเอียด:{" "}
                        </span>
                        <MathRenderer content={rev.explanation_latex} />
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}
