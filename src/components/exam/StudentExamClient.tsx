"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  Clock,
  CloudCheck,
  Eye,
  KeyRound,
  Loader2,
  Lock,
  RefreshCw,
  Send,
  ShieldAlert,
  XCircle,
} from "lucide-react";
import { MathRenderer } from "@/components/MathRenderer";
import { PhotoWorkUploader } from "@/components/exam/PhotoWorkUploader";
import { createClient } from "@/lib/supabase/client";
import type { StudentExamStatePayload } from "@/lib/exam-server";
import type {
  RenderedQuestionForStudent,
  StudentResponseJson,
} from "@/lib/exam-engine";

function formatTimer(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function isQuestionAnswered(
  q: RenderedQuestionForStudent,
  resp: StudentResponseJson | undefined,
  hasUploadedPhoto?: boolean
): boolean {
  if (q.q_type === "photo") {
    return Boolean(hasUploadedPhoto || q.photo_storage_path);
  }
  if (!resp) return false;
  if (q.q_type === "mc") return Boolean(resp.choice_id);
  if (q.q_type === "fill") return Boolean(resp.text?.trim());
  if (q.q_type === "step") {
    if (!resp.steps || q.steps.length === 0) return false;
    return q.steps.every((s) => Boolean(resp.steps?.[s.id]?.trim()));
  }
  return false;
}

export function StudentExamClient({
  initialState,
  studentName,
}: {
  initialState: StudentExamStatePayload;
  studentName: string;
}) {
  const sessionId = initialState.session.id;

  const [examState, setExamState] =
    useState<StudentExamStatePayload>(initialState);
  const [roomCode, setRoomCode] = useState("");
  const [showRetakeForm, setShowRetakeForm] = useState(false);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [responses, setResponses] = useState<
    Record<string, StudentResponseJson>
  >(() => {
    const map: Record<string, StudentResponseJson> = {};
    for (const q of initialState.active_attempt?.questions ?? []) {
      map[q.question_id] = q.saved_response ?? {};
    }
    return map;
  });

  const [uploadedPhotos, setUploadedPhotos] = useState<
    Record<string, { path: string; url: string | null }>
  >(() => {
    const map: Record<string, { path: string; url: string | null }> = {};
    for (const q of initialState.active_attempt?.questions ?? []) {
      if (q.photo_storage_path) {
        map[q.question_id] = {
          path: q.photo_storage_path,
          url: q.photo_signed_url ?? null,
        };
      }
    }
    return map;
  });

  // Server clock offset so client clock drift cannot manipulate timer
  const serverOffsetMsRef = useRef<number>(0);

  useEffect(() => {
    serverOffsetMsRef.current =
      new Date(initialState.server_now).getTime() - Date.now();
  }, [initialState.server_now]);

  const [remainingSec, setRemainingSec] = useState<number>(() => {
    if (!initialState.active_attempt) return 0;
    const expiresMs = new Date(initialState.active_attempt.expires_at).getTime();
    const serverNowMs = new Date(initialState.server_now).getTime();
    return Math.max(0, Math.floor((expiresMs - serverNowMs) / 1000));
  });

  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [tabWarning, setTabWarning] = useState<string | null>(null);
  const [tabSwitchCount, setTabSwitchCount] = useState(
    initialState.active_attempt?.tab_switch_count ?? 0
  );
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [realtimeReady, setRealtimeReady] = useState(false);

  const channelRef = useRef<ReturnType<ReturnType<typeof createClient>["channel"]> | null>(null);
  const debounceTimersRef = useRef<Map<string, number>>(new Map());
  const awayStartedAtRef = useRef<number | null>(null);
  const autoSubmittedRef = useRef(false);

  const syncFromServerState = useCallback((next: StudentExamStatePayload) => {
    setExamState(next);
    serverOffsetMsRef.current = new Date(next.server_now).getTime() - Date.now();

    if (next.active_attempt) {
      const map: Record<string, StudentResponseJson> = {};
      const photoMap: Record<string, { path: string; url: string | null }> = {};
      for (const q of next.active_attempt.questions) {
        map[q.question_id] = q.saved_response ?? {};
        if (q.photo_storage_path) {
          photoMap[q.question_id] = {
            path: q.photo_storage_path,
            url: q.photo_signed_url ?? null,
          };
        }
      }
      setResponses(map);
      setUploadedPhotos(photoMap);
      setTabSwitchCount(next.active_attempt.tab_switch_count);
      const expiresMs = new Date(next.active_attempt.expires_at).getTime();
      const serverNowMs = new Date(next.server_now).getTime();
      setRemainingSec(Math.max(0, Math.floor((expiresMs - serverNowMs) / 1000)));
    }
  }, []);

  const refreshState = useCallback(async () => {
    try {
      const res = await fetch(`/api/student/exams/${sessionId}`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = (await res.json()) as StudentExamStatePayload;
      setExamState((prev) => {
        // ระหว่างทำข้อสอบ อัปเดตเฉพาะสถานะ session/reveal โดยไม่เขียนทับ responses ในเครื่อง
        if (prev.active_attempt && data.active_attempt) {
          return {
            ...prev,
            session: data.session,
            reveal_review: data.reveal_review,
          };
        }
        return data;
      });
    } catch {
      // Ignore transient drops
    }
  }, [sessionId]);

  const notifyAdminRealtime = useCallback(async () => {
    try {
      await channelRef.current?.send({
        type: "broadcast",
        event: "attempt_updated",
        payload: { sessionId, at: Date.now() },
      });
    } catch {
      // Best-effort broadcast
    }
  }, [sessionId]);

  // Supabase Realtime: รับสัญญาณเมื่อครูกด "เปิดเฉลยทั้งห้อง" หรือเปิด/ปิดห้องสอบ
  useEffect(() => {
    let active = true;
    const supabase = createClient();

    const channel = supabase
      .channel(`exam-session:${sessionId}`, {
        config: { broadcast: { self: false } },
      })
      .on("broadcast", { event: "session_updated" }, () => {
        if (active) void refreshState();
      })
      .subscribe((status) => {
        if (active) setRealtimeReady(status === "SUBSCRIBED");
      });

    channelRef.current = channel;

    return () => {
      active = false;
      channelRef.current = null;
      void supabase.removeChannel(channel);
    };
  }, [sessionId, refreshState]);

  // Auto-save helper
  const saveAnswerNow = useCallback(
    async (questionId: string, response: StudentResponseJson) => {
      const attemptId = examState.active_attempt?.id;
      if (!attemptId) return;
      setSaveState("saving");
      try {
        const res = await fetch(`/api/student/exams/${sessionId}/save`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            attempt_id: attemptId,
            question_id: questionId,
            response,
          }),
        });
        setSaveState(res.ok ? "saved" : "error");
      } catch {
        setSaveState("error");
      }
    },
    [examState.active_attempt?.id, sessionId]
  );

  const scheduleAutoSave = useCallback(
    (questionId: string, nextResponse: StudentResponseJson, immediate = false) => {
      const existing = debounceTimersRef.current.get(questionId);
      if (existing) {
        window.clearTimeout(existing);
        debounceTimersRef.current.delete(questionId);
      }

      if (immediate) {
        void saveAnswerNow(questionId, nextResponse);
        return;
      }

      setSaveState("saving");
      const timerId = window.setTimeout(() => {
        debounceTimersRef.current.delete(questionId);
        void saveAnswerNow(questionId, nextResponse);
      }, 400);
      debounceTimersRef.current.set(questionId, timerId);
    },
    [saveAnswerNow]
  );

  // Submit attempt
  const handleSubmitExam = useCallback(
    async (isAutoTimeUp = false) => {
      const currentAttempt = examState.active_attempt;
      if (!currentAttempt) return;
      const attemptId = currentAttempt.id;

      if (!isAutoTimeUp) {
        const unansweredCount = currentAttempt.questions.filter(
          (q) =>
            !isQuestionAnswered(
              q,
              responses[q.question_id],
              Boolean(uploadedPhotos[q.question_id]?.path)
            )
        ).length;
        const msg =
          unansweredCount > 0
            ? `ยังมีข้อที่ยังไม่ได้ตอบ ${unansweredCount} ข้อ ยืนยันการส่งคำตอบหรือไม่?`
            : "ยืนยันการส่งคำตอบข้อสอบชุดนี้หรือไม่?";
        if (!window.confirm(msg)) return;
      }

      setBusy("submit");
      setError(null);
      try {
        // Flush pending debounced saves immediately before submit
        for (const [qId, timerId] of debounceTimersRef.current.entries()) {
          window.clearTimeout(timerId);
          debounceTimersRef.current.delete(qId);
          if (responses[qId]) {
            await saveAnswerNow(qId, responses[qId]);
          }
        }

        const res = await fetch(`/api/student/exams/${sessionId}/submit`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ attempt_id: attemptId }),
        });
        const data = (await res.json()) as StudentExamStatePayload & {
          error?: string;
        };
        if (!res.ok) {
          setError(data.error ?? "ส่งคำตอบไม่สำเร็จ กรุณาลองใหม่");
          return;
        }
        syncFromServerState(data);
        setShowRetakeForm(false);
        await notifyAdminRealtime();
      } finally {
        setBusy(null);
      }
    },
    [
      examState.active_attempt,
      responses,
      uploadedPhotos,
      saveAnswerNow,
      sessionId,
      syncFromServerState,
      notifyAdminRealtime,
    ]
  );

  // Server-synced countdown timer
  const activeAttemptId = examState.active_attempt?.id ?? null;
  const activeExpiresAt = examState.active_attempt?.expires_at ?? null;

  useEffect(() => {
    if (!activeAttemptId || !activeExpiresAt) return;
    autoSubmittedRef.current = false;

    const expiresMs = new Date(activeExpiresAt).getTime();
    const tick = () => {
      const approxServerNow = Date.now() + serverOffsetMsRef.current;
      const secsLeft = Math.max(0, Math.floor((expiresMs - approxServerNow) / 1000));
      setRemainingSec(secsLeft);
      if (secsLeft <= 0 && !autoSubmittedRef.current) {
        autoSubmittedRef.current = true;
        void handleSubmitExam(true);
      }
    };

    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [activeAttemptId, activeExpiresAt, handleSubmitExam]);

  // Tab-Switch Detection (visibilitychange + blur/focus)
  useEffect(() => {
    if (!activeAttemptId) return;

    const reportTabReturn = async () => {
      if (awayStartedAtRef.current === null) return;
      const awaySec = Math.max(
        1,
        Math.round((Date.now() - awayStartedAtRef.current) / 1000)
      );
      awayStartedAtRef.current = null;

      try {
        const res = await fetch(`/api/student/exams/${sessionId}/tab-switch`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            attempt_id: activeAttemptId,
            away_sec: awaySec,
          }),
        });
        if (res.ok) {
          const data = (await res.json()) as {
            tab_switch_count?: number;
            tab_away_sec?: number;
          };
          const count = data.tab_switch_count ?? 1;
          setTabSwitchCount(count);
          setTabWarning(
            `ตรวจพบการสลับหน้าจอ/แอป (สะสม ${count} ครั้ง, ${data.tab_away_sec ?? awaySec} วินาที) ระบบได้บันทึกส่งให้คุณครูแล้ว`
          );
          void notifyAdminRealtime();
        }
      } catch {
        // Ignore transient network errors
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        if (awayStartedAtRef.current === null) {
          awayStartedAtRef.current = Date.now();
        }
      } else if (document.visibilityState === "visible") {
        void reportTabReturn();
      }
    };

    const handleBlur = () => {
      if (awayStartedAtRef.current === null) {
        awayStartedAtRef.current = Date.now();
      }
    };

    const handleFocus = () => {
      void reportTabReturn();
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("blur", handleBlur);
    window.addEventListener("focus", handleFocus);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("blur", handleBlur);
      window.removeEventListener("focus", handleFocus);
    };
  }, [activeAttemptId, sessionId, notifyAdminRealtime]);

  async function handleStartExam(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy("start");
    setError(null);

    try {
      const res = await fetch(`/api/student/exams/${sessionId}/start`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ room_code: roomCode.trim() }),
      });
      const data = (await res.json()) as StudentExamStatePayload & {
        error?: string;
      };
      if (!res.ok) {
        setError(data.error ?? "ไม่สามารถเข้าห้องสอบได้");
        return;
      }
      setRoomCode("");
      setCurrentIndex(0);
      setShowRetakeForm(false);
      syncFromServerState(data);
      await notifyAdminRealtime();
    } finally {
      setBusy(null);
    }
  }

  const activeAttempt = examState.active_attempt;
  const activeQuestions = useMemo(
    () => activeAttempt?.questions ?? [],
    [activeAttempt]
  );
  const currentQuestion = activeQuestions[currentIndex] ?? null;

  const submittedAttempts = useMemo(
    () =>
      examState.attempts.filter(
        (a) => a.status === "submitted" || a.status === "graded"
      ),
    [examState.attempts]
  );

  const canRetake =
    !activeAttempt &&
    examState.session.is_open &&
    examState.attempts.length > 0 &&
    examState.attempts.length < examState.session.exam.max_attempts;

  const choiceLetters = ["ก", "ข", "ค", "ง"];

  // =========================================================================
  // VIEW 1: ACTIVE EXAM TAKING (Anti-Cheat + One-by-One + Auto-Save)
  // =========================================================================
  if (activeAttempt && currentQuestion) {
    const currentResp = responses[currentQuestion.question_id] ?? {};
    const answeredTotal = activeQuestions.filter((q) =>
      isQuestionAnswered(
        q,
        responses[q.question_id],
        Boolean(uploadedPhotos[q.question_id]?.path)
      )
    ).length;

    return (
      <div
        onCopy={(e) => e.preventDefault()}
        onCut={(e) => e.preventDefault()}
        onPaste={(e) => e.preventDefault()}
        onContextMenu={(e) => e.preventDefault()}
        className="mx-auto max-w-4xl space-y-5 px-4 py-6 sm:px-6 sm:py-8 select-none"
      >
        {/* Top Exam Status Bar */}
        <div className="sticky top-16 z-30 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-surface/95 p-4 shadow-sm backdrop-blur-md">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="rounded-md bg-accent px-2 py-0.5 font-bold text-white">
                {examState.session.exam.exam_type === "post"
                  ? "Post-test"
                  : "Pre-test"}{" "}
                • รอบที่ {activeAttempt.attempt_no}
              </span>
              {activeAttempt.paper_code ? (
                <span className="rounded-md bg-surface-muted px-2 py-0.5 font-mono font-semibold text-foreground">
                  โค้ดประจำตัว: {activeAttempt.paper_code}
                </span>
              ) : null}
              <span className="text-muted">{studentName}</span>
            </div>
            <h1 className="mt-1 font-heading text-base font-bold text-foreground sm:text-lg">
              {examState.session.exam.title}
            </h1>
          </div>

          <div className="flex items-center gap-3">
            {/* Auto-save indicator */}
            <span className="hidden items-center gap-1 text-xs text-muted sm:inline-flex">
              {saveState === "saving" ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-accent" />
                  กำลังบันทึก...
                </>
              ) : saveState === "error" ? (
                <>
                  <AlertTriangle className="h-3.5 w-3.5 text-red-500" />
                  บันทึกล้มเหลว
                </>
              ) : (
                <>
                  <CloudCheck className="h-4 w-4 text-emerald-500" />
                  บันทึกอัตโนมัติแล้ว
                </>
              )}
            </span>

            {/* Countdown Timer */}
            <div
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 font-mono text-base font-bold ${
                remainingSec <= 180
                  ? "animate-pulse bg-red-500/15 text-red-600 dark:text-red-300"
                  : "bg-accent-soft text-accent"
              }`}
            >
              <Clock className="h-4 w-4" aria-hidden="true" />
              {formatTimer(remainingSec)}
            </div>
          </div>
        </div>

        {/* Anti-Cheat Tab-Switch Warning */}
        {tabWarning ? (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3.5 text-sm text-amber-900 dark:text-amber-200"
          >
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
            <span>{tabWarning}</span>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-surface-muted/60 px-4 py-2 text-xs text-muted">
            <span>
              ระบบป้องกันการลอกทำงานอยู่: ปิดคัดลอก/วาง และตรวจจับการสลับหน้าจอ
              (สลับแล้ว {tabSwitchCount} ครั้ง)
            </span>
            <span>
              ตอบแล้ว {answeredTotal}/{activeQuestions.length} ข้อ
            </span>
          </div>
        )}

        {error ? (
          <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3.5 text-sm text-red-700 dark:text-red-300">
            {error}
          </div>
        ) : null}

        {/* Question Number Pills */}
        <div className="flex flex-wrap gap-1.5">
          {activeQuestions.map((q, idx) => {
            const answered = isQuestionAnswered(
              q,
              responses[q.question_id],
              Boolean(uploadedPhotos[q.question_id]?.path)
            );
            const isCurrent = idx === currentIndex;
            return (
              <button
                key={q.question_id}
                type="button"
                onClick={() => setCurrentIndex(idx)}
                className={`h-10 min-w-10 rounded-xl px-2 text-xs font-bold transition-colors cursor-pointer sm:h-9 sm:w-9 sm:min-w-9 ${
                  isCurrent
                    ? "bg-accent text-white shadow-xs"
                    : answered
                      ? "border border-emerald-500/40 bg-emerald-500/15 text-emerald-800 dark:text-emerald-300"
                      : "border border-border bg-surface text-muted hover:text-foreground"
                }`}
              >
                {idx + 1}
              </button>
            );
          })}
        </div>

        {/* One-by-One Question Card */}
        <section className="rounded-2xl border border-border bg-surface p-4 shadow-xs sm:p-8">
          <div className="flex items-center justify-between text-xs text-muted">
            <span className="font-semibold text-accent">
              ข้อที่ {currentIndex + 1} จาก {activeQuestions.length}
            </span>
            <span>{currentQuestion.points} คะแนน</span>
          </div>

          <div className="mt-4 max-w-full overflow-x-auto text-base font-medium leading-relaxed text-foreground sm:text-lg">
            <MathRenderer content={currentQuestion.prompt_latex} />
          </div>

          {currentQuestion.graph_image_url ? (
            <div className="mt-4 overflow-hidden rounded-xl border border-border bg-background p-3 text-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={currentQuestion.graph_image_url}
                alt={`รูปประกอบข้อที่ ${currentIndex + 1}`}
                className="mx-auto max-h-72 rounded-lg object-contain"
              />
            </div>
          ) : null}

          {/* Answer Input by Question Type */}
          <div className="mt-6">
            {currentQuestion.q_type === "mc" ? (
              <div className="grid gap-2.5">
                {currentQuestion.choices.map((choice, idx) => {
                  const isSelected = currentResp.choice_id === choice.id;
                  return (
                    <button
                      key={choice.id}
                      type="button"
                      onClick={() => {
                        const nextResp: StudentResponseJson = {
                          choice_id: choice.id,
                        };
                        setResponses((prev) => ({
                          ...prev,
                          [currentQuestion.question_id]: nextResp,
                        }));
                        scheduleAutoSave(currentQuestion.question_id, nextResp, true);
                      }}
                      className={`flex min-h-[48px] w-full items-center gap-3 overflow-x-auto rounded-xl border px-3.5 py-3 text-left text-sm transition-colors cursor-pointer sm:px-4 sm:py-3.5 ${
                        isSelected
                          ? "border-accent bg-accent-soft/75 text-foreground shadow-xs"
                          : "border-border bg-background text-foreground hover:border-accent/40 hover:bg-surface-muted"
                      }`}
                    >
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-bold ${
                          isSelected
                            ? "bg-accent text-white"
                            : "bg-surface-muted text-muted"
                        }`}
                      >
                        {choiceLetters[idx] ?? idx + 1}
                      </span>
                      <div className="min-w-0 flex-1 overflow-x-auto">
                        <MathRenderer content={choice.label_latex} />
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : null}

            {currentQuestion.q_type === "fill" ? (
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-muted">
                  พิมพ์คำตอบของคุณ (รองรับจำนวนเต็ม ทศนิยม หรือเศษส่วน เช่น 3/4)
                </label>
                <input
                  type="text"
                  value={currentResp.text ?? ""}
                  onChange={(e) => {
                    const nextResp: StudentResponseJson = {
                      text: e.target.value,
                    };
                    setResponses((prev) => ({
                      ...prev,
                      [currentQuestion.question_id]: nextResp,
                    }));
                    scheduleAutoSave(currentQuestion.question_id, nextResp, false);
                  }}
                  onBlur={() =>
                    scheduleAutoSave(
                      currentQuestion.question_id,
                      responses[currentQuestion.question_id] ?? {},
                      true
                    )
                  }
                  placeholder="กรอกคำตอบ..."
                  className="w-full max-w-md rounded-xl border border-border bg-background px-4 py-3 font-mono text-base text-foreground focus:border-accent focus:outline-none select-text"
                />
              </div>
            ) : null}

            {currentQuestion.q_type === "step" ? (
              <div className="space-y-3">
                <p className="text-xs font-semibold text-muted">
                  เติมคำตอบให้ครบทุกขั้นตอนตามลำดับ
                </p>
                {currentQuestion.steps.map((step) => {
                  const val = currentResp.steps?.[step.id] ?? "";
                  return (
                    <div
                      key={step.id}
                      className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-background p-3.5"
                    >
                      <div className="flex-1 text-sm text-foreground">
                        <MathRenderer content={step.label_latex} />
                      </div>
                      <input
                        type="text"
                        value={val}
                        onChange={(e) => {
                          const nextResp: StudentResponseJson = {
                            steps: {
                              ...(currentResp.steps ?? {}),
                              [step.id]: e.target.value,
                            },
                          };
                          setResponses((prev) => ({
                            ...prev,
                            [currentQuestion.question_id]: nextResp,
                          }));
                          scheduleAutoSave(
                            currentQuestion.question_id,
                            nextResp,
                            false
                          );
                        }}
                        placeholder="คำตอบ"
                        className="w-36 rounded-lg border border-border bg-surface px-3 py-2 font-mono text-sm text-foreground focus:border-accent focus:outline-none select-text"
                      />
                    </div>
                  );
                })}
              </div>
            ) : null}

            {currentQuestion.q_type === "photo" ? (
              <PhotoWorkUploader
                key={currentQuestion.question_id}
                sessionId={sessionId}
                attemptId={activeAttempt.id}
                questionId={currentQuestion.question_id}
                paperCode={activeAttempt.paper_code}
                initialPhotoUrl={
                  uploadedPhotos[currentQuestion.question_id]?.url ??
                  currentQuestion.photo_signed_url ??
                  null
                }
                initialStoragePath={
                  uploadedPhotos[currentQuestion.question_id]?.path ??
                  currentQuestion.photo_storage_path ??
                  null
                }
                onUploaded={(storagePath, signedUrl) => {
                  setUploadedPhotos((prev) => ({
                    ...prev,
                    [currentQuestion.question_id]: {
                      path: storagePath,
                      url: signedUrl,
                    },
                  }));
                  setSaveState("saved");
                  void notifyAdminRealtime();
                }}
              />
            ) : null}
          </div>

          {/* Prev / Next / Submit */}
          <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
            <button
              type="button"
              disabled={currentIndex === 0}
              onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-4 py-2.5 text-sm font-semibold text-foreground hover:bg-surface-muted disabled:opacity-40 cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" />
              ข้อก่อนหน้า
            </button>

            <div className="flex items-center gap-2">
              {currentIndex < activeQuestions.length - 1 ? (
                <button
                  type="button"
                  onClick={() =>
                    setCurrentIndex((i) =>
                      Math.min(activeQuestions.length - 1, i + 1)
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-white hover:bg-accent-hover cursor-pointer"
                >
                  ข้อถัดไป
                  <ArrowRight className="h-4 w-4" />
                </button>
              ) : null}

              <button
                type="button"
                disabled={busy === "submit"}
                onClick={() => void handleSubmitExam(false)}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60 cursor-pointer"
              >
                {busy === "submit" ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
                ส่งคำตอบ
              </button>
            </div>
          </div>
        </section>
      </div>
    );
  }

  // =========================================================================
  // VIEW 2: GATE SCREEN (4-Digit Code) OR SUBMITTED RESULTS + REALTIME REVEAL
  // =========================================================================
  const showCodeGate =
    submittedAttempts.length === 0 || (canRetake && showRetakeForm);

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6 sm:py-10">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-accent hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          กลับห้องเรียนของฉัน
        </Link>

        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ${
            realtimeReady
              ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
              : "bg-surface-muted text-muted"
          }`}
        >
          <span
            className={`h-2 w-2 rounded-full ${
              realtimeReady ? "bg-emerald-500" : "bg-slate-400"
            }`}
          />
          {realtimeReady ? "เชื่อมต่อห้องสอบ Realtime แล้ว" : "กำลังเชื่อมต่อ..."}
        </span>
      </div>

      {/* Exam Overview Header */}
      <section className="rounded-2xl border border-border bg-surface p-6 shadow-xs">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span
            className={`rounded-md px-2.5 py-0.5 font-bold uppercase ${
              examState.session.exam.exam_type === "post"
                ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                : "bg-sky-500/15 text-sky-700 dark:text-sky-300"
            }`}
          >
            {examState.session.exam.exam_type === "post"
              ? "Post-test (ซ่อมได้ 1 ครั้ง ยึดคะแนนสูงสุด)"
              : "Pre-test"}
          </span>
          <span className="rounded-full bg-surface-muted px-2.5 py-0.5 text-muted">
            {examState.session.exam.questions_count} ข้อ •{" "}
            {examState.session.exam.time_limit_min} นาที • คะแนนเต็ม{" "}
            {examState.max_possible_score}
          </span>
        </div>

        <h1 className="mt-3 font-heading text-2xl font-bold text-foreground">
          {examState.session.exam.title}
        </h1>
        {examState.session.exam.lesson_title ? (
          <p className="mt-1 text-sm text-muted">
            บทเรียน: {examState.session.exam.lesson_title}
          </p>
        ) : null}
      </section>

      {error ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-700 dark:text-red-300"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      ) : null}

      {/* Submitted Score Summary */}
      {submittedAttempts.length > 0 ? (
        <section className="rounded-2xl border border-emerald-500/30 bg-surface p-6 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-emerald-600 dark:text-emerald-400">
                ผลการสอบของคุณ
              </p>
              <div className="mt-1 flex items-baseline gap-2">
                <Award className="h-6 w-6 text-amber-500" />
                <span className="font-heading text-3xl font-bold text-foreground">
                  {examState.best_score} / {examState.max_possible_score}
                </span>
                <span className="text-xs text-muted">
                  (คะแนนสูงสุดที่ยึดลง ปพ.5)
                </span>
              </div>
            </div>

            {canRetake && !showRetakeForm ? (
              <button
                type="button"
                onClick={() => setShowRetakeForm(true)}
                className="inline-flex items-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-white hover:bg-accent-hover cursor-pointer"
              >
                <RefreshCw className="h-4 w-4" />
                สอบซ่อมรอบที่ {submittedAttempts.length + 1} (ยึดคะแนนสูงสุด)
              </button>
            ) : null}
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2">
            {submittedAttempts.map((att) => (
              <div
                key={att.id}
                className="rounded-xl border border-border bg-background p-3.5 text-sm"
              >
                <p className="font-semibold text-foreground">
                  รอบที่ {att.attempt_no}:{" "}
                  <span className="text-accent">
                    {att.total_score} / {examState.max_possible_score} คะแนน
                  </span>
                </p>
                <p className="mt-1 text-xs text-muted">
                  สลับหน้าจอ {att.tab_switch_count} ครั้ง ({att.tab_away_sec} วินาที)
                </p>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {/* 4-Digit Room Code Gate */}
      {showCodeGate ? (
        <section className="rounded-2xl border border-border bg-surface p-6 shadow-xs sm:p-8">
          {!examState.session.is_open ? (
            <div className="text-center py-4">
              <Lock className="mx-auto h-10 w-10 text-muted" />
              <h2 className="mt-3 font-heading text-lg font-bold text-foreground">
                ขณะนี้ห้องสอบปิดอยู่
              </h2>
              <p className="mt-1 text-sm text-muted">
                กรุณารอคุณครูลัยลากดเปิดห้องสอบในห้องเรียน
              </p>
            </div>
          ) : (
            <form
              onSubmit={handleStartExam}
              className="mx-auto max-w-sm space-y-4 text-center"
            >
              <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-accent-soft text-accent">
                <KeyRound className="h-6 w-6" />
              </span>
              <h2 className="font-heading text-xl font-bold text-foreground">
                {submittedAttempts.length > 0
                  ? `กรอกรหัส 4 หลักเพื่อเริ่มสอบซ่อมรอบที่ ${submittedAttempts.length + 1}`
                  : "กรอกรหัสเปิดห้องสอบ 4 หลัก"}
              </h2>
              <p className="text-xs text-muted">
                รับรหัส 4 หลักจากหน้ากระดานของคุณครูลัยลา (เมื่อเริ่มแล้วระบบจะจับเวลาทันทีและสุ่มตัวเลขโจทย์เฉพาะเครื่องคุณ)
              </p>

              <input
                type="text"
                inputMode="numeric"
                maxLength={4}
                required
                value={roomCode}
                onChange={(e) =>
                  setRoomCode(e.target.value.replace(/[^0-9]/g, "").slice(0, 4))
                }
                placeholder="0000"
                className="w-full rounded-xl border-2 border-border bg-background px-4 py-3 text-center font-mono text-3xl font-bold tracking-[0.4em] text-foreground focus:border-accent focus:outline-none"
              />

              <button
                type="submit"
                disabled={roomCode.length !== 4 || busy === "start"}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-accent px-5 py-3 text-sm font-semibold text-white hover:bg-accent-hover disabled:opacity-50 cursor-pointer"
              >
                {busy === "start" ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <ArrowRight className="h-4 w-4" />
                )}
                เริ่มทำข้อสอบทันที
              </button>
            </form>
          )}
        </section>
      ) : null}

      {/* Answer Reveal Section (Locked until Teacher clicks "เปิดเฉลยทั้งห้อง") */}
      {submittedAttempts.length > 0 ? (
        examState.session.reveal_answers && examState.reveal_review ? (
          <section className="space-y-4">
            <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-300">
              <Eye className="h-5 w-5" />
              <h2 className="font-heading text-xl font-bold">
                เฉลยและผลการตรวจรายข้อ (คุณครูเปิดเฉลยแล้ว)
              </h2>
            </div>

            {examState.reveal_review.map((round) => (
              <div
                key={round.attempt_no}
                className="space-y-3 rounded-2xl border border-border bg-surface p-5 shadow-xs"
              >
                <h3 className="font-heading text-base font-bold text-foreground">
                  เฉลยรอบที่ {round.attempt_no} (ได้ {round.total_score} คะแนน)
                </h3>

                <div className="space-y-3">
                  {round.items.map(({ question, review }, idx) => (
                    <article
                      key={question.question_id}
                      className={`rounded-xl border p-4 ${
                        review.is_correct
                          ? "border-emerald-500/30 bg-emerald-500/5"
                          : "border-red-500/30 bg-red-500/5"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-bold text-foreground">
                          ข้อที่ {idx + 1}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 font-semibold ${
                            review.is_correct
                              ? "text-emerald-700 dark:text-emerald-300"
                              : "text-red-600 dark:text-red-300"
                          }`}
                        >
                          {review.is_correct ? (
                            <CheckCircle2 className="h-4 w-4" />
                          ) : (
                            <XCircle className="h-4 w-4" />
                          )}
                          {review.earned_score} / {review.max_points} คะแนน
                        </span>
                      </div>

                      <div className="mt-2 text-sm text-foreground">
                        <MathRenderer content={question.prompt_latex} />
                      </div>

                      <div className="mt-3 space-y-1 text-xs">
                        <p className="font-semibold text-emerald-700 dark:text-emerald-300">
                          เฉลยที่ถูกต้อง:{" "}
                          <MathRenderer
                            content={review.correct_display}
                            className="inline"
                          />
                        </p>

                        {review.step_results ? (
                          <ul className="mt-2 space-y-1 pl-2">
                            {review.step_results.map((sr) => (
                              <li key={sr.id} className="text-muted">
                                <MathRenderer
                                  content={sr.label_latex}
                                  className="inline"
                                />{" "}
                                คำตอบของคุณ:{" "}
                                <strong className="font-mono text-foreground">
                                  {sr.student_value || "-"}
                                </strong>{" "}
                                (เฉลย:{" "}
                                <strong className="font-mono text-emerald-600 dark:text-emerald-400">
                                  {sr.expected_value}
                                </strong>
                                )
                              </li>
                            ))}
                          </ul>
                        ) : null}

                        {review.explanation_latex ? (
                          <div className="mt-2 rounded-lg bg-background p-2.5 text-muted">
                            <span className="font-semibold text-foreground">
                              วิธีคิด:{" "}
                            </span>
                            <MathRenderer
                              content={review.explanation_latex}
                              className="inline"
                            />
                          </div>
                        ) : null}
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            ))}
          </section>
        ) : (
          <section className="rounded-2xl border border-dashed border-border bg-surface p-6 text-center">
            <Lock className="mx-auto h-8 w-8 text-muted" />
            <h2 className="mt-2 font-heading text-base font-bold text-foreground">
              ยังไม่เปิดเฉลยข้อสอบ
            </h2>
            <p className="mt-1 text-xs text-muted">
              รอคุณครูลัยลากดปุ่ม &quot;เปิดเฉลยทั้งห้อง&quot; หน้าจอนี้จะแสดงเฉลยอัตโนมัติทันทีผ่าน
              Supabase Realtime
            </p>
          </section>
        )
      ) : null}
    </div>
  );
}
