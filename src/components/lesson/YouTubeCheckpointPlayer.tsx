"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import {
  Award,
  CheckCircle2,
  HelpCircle,
  Loader2,
  Play,
  PlayCircle,
  SkipForward,
  VideoOff,
  XCircle,
} from "lucide-react";
import { MathRenderer } from "@/components/MathRenderer";
import {
  extractYouTubeVideoId,
  formatSeconds,
  type VideoCheckpointItem,
} from "@/lib/curriculum";

interface YTPlayerInstance {
  getCurrentTime: () => number;
  pauseVideo: () => void;
  playVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead?: boolean) => void;
  destroy: () => void;
}

interface YTNamespace {
  Player: new (
    elementId: string | HTMLElement,
    options: {
      videoId: string;
      playerVars?: Record<string, string | number>;
      events?: {
        onReady?: () => void;
        onStateChange?: (event: { data: number }) => void;
      };
    }
  ) => YTPlayerInstance;
  PlayerState: {
    PLAYING: number;
    PAUSED: number;
    ENDED: number;
  };
}

declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let ytApiPromise: Promise<YTNamespace> | null = null;

function loadYouTubeIframeApi(): Promise<YTNamespace> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Browser only"));
  }
  if (window.YT?.Player) {
    return Promise.resolve(window.YT);
  }
  if (ytApiPromise) {
    return ytApiPromise;
  }

  ytApiPromise = new Promise<YTNamespace>((resolve) => {
    const previousReady = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      if (previousReady) previousReady();
      if (window.YT) resolve(window.YT);
    };

    const existingScript = document.querySelector(
      'script[src="https://www.youtube.com/iframe_api"]'
    );
    if (!existingScript) {
      const tag = document.createElement("script");
      tag.src = "https://www.youtube.com/iframe_api";
      tag.async = true;
      document.head.appendChild(tag);
    }
  });

  return ytApiPromise;
}

interface YouTubeCheckpointPlayerProps {
  lessonId: string;
  youtubeUrl: string | null;
  checkpoints: VideoCheckpointItem[];
  isStudent: boolean;
  onExpUpdated?: (newTotalExp: number) => void;
}

export function YouTubeCheckpointPlayer({
  lessonId,
  youtubeUrl,
  checkpoints,
  isStudent,
  onExpUpdated,
}: YouTubeCheckpointPlayerProps) {
  const videoId = extractYouTubeVideoId(youtubeUrl);
  const rawId = useId();
  const containerId = `yt-player-${rawId.replace(/[^a-zA-Z0-9_-]/g, "")}`;

  const playerRef = useRef<YTPlayerInstance | null>(null);
  const pollTimerRef = useRef<number | null>(null);
  const triggeredIdsRef = useRef<Set<string>>(new Set());

  const [playerReady, setPlayerReady] = useState(false);
  const [activeCheckpoint, setActiveCheckpoint] =
    useState<VideoCheckpointItem | null>(null);
  const [completedIds, setCompletedIds] = useState<string[]>([]);
  const [selectedChoice, setSelectedChoice] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    correct: boolean;
    message: string;
    explanation?: string;
    expAwarded?: number;
  } | null>(null);

  const stopPolling = useCallback(() => {
    if (pollTimerRef.current !== null) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  }, []);

  const openCheckpoint = useCallback((cp: VideoCheckpointItem) => {
    setActiveCheckpoint(cp);
    setSelectedChoice(null);
    setFeedback(null);
  }, []);

  const startPolling = useCallback(() => {
    stopPolling();
    if (checkpoints.length === 0) return;

    pollTimerRef.current = window.setInterval(() => {
      const player = playerRef.current;
      if (!player) return;

      let currentTime = 0;
      try {
        currentTime = player.getCurrentTime();
      } catch {
        return;
      }

      const nextDue = checkpoints.find(
        (cp) =>
          !triggeredIdsRef.current.has(cp.id) &&
          currentTime >= cp.time_sec &&
          currentTime <= cp.time_sec + 3
      );

      if (nextDue) {
        triggeredIdsRef.current.add(nextDue.id);
        try {
          player.pauseVideo();
        } catch {
          // Ignore pause errors
        }
        stopPolling();
        openCheckpoint(nextDue);
      }
    }, 350);
  }, [checkpoints, openCheckpoint, stopPolling]);

  useEffect(() => {
    if (!videoId) return;

    let destroyed = false;
    triggeredIdsRef.current = new Set();

    loadYouTubeIframeApi()
      .then((YT) => {
        if (destroyed) return;

        const player = new YT.Player(containerId, {
          videoId,
          playerVars: {
            rel: 0,
            modestbranding: 1,
            playsinline: 1,
          },
          events: {
            onReady: () => {
              if (!destroyed) setPlayerReady(true);
            },
            onStateChange: (event) => {
              if (destroyed) return;
              if (event.data === YT.PlayerState.PLAYING) {
                startPolling();
              } else {
                stopPolling();
              }
            },
          },
        });

        playerRef.current = player;
      })
      .catch(() => {
        // Ignore if YT API fails to load
      });

    return () => {
      destroyed = true;
      stopPolling();
      try {
        playerRef.current?.destroy();
      } catch {
        // Ignore destroy errors
      }
      playerRef.current = null;
      setPlayerReady(false);
    };
  }, [videoId, containerId, startPolling, stopPolling]);

  async function handleSubmitAnswer() {
    if (!activeCheckpoint || selectedChoice === null) return;
    setSubmitting(true);
    setFeedback(null);

    try {
      if (isStudent) {
        const res = await fetch("/api/student/checkpoints/reward", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            lesson_id: lessonId,
            checkpoint_id: activeCheckpoint.id,
            selected_index: selectedChoice,
          }),
        });
        const data = (await res.json()) as {
          ok?: boolean;
          correct?: boolean;
          exp_awarded?: number;
          total_exp?: number;
          explanation_latex?: string | null;
          message?: string;
          error?: string;
        };

        if (!res.ok) {
          setFeedback({
            correct: false,
            message: data.error ?? "ไม่สามารถตรวจคำตอบได้ในขณะนี้",
          });
          return;
        }

        if (data.correct) {
          setCompletedIds((prev) =>
            prev.includes(activeCheckpoint.id)
              ? prev
              : [...prev, activeCheckpoint.id]
          );
          if (typeof data.total_exp === "number" && onExpUpdated) {
            onExpUpdated(data.total_exp);
          }
          setFeedback({
            correct: true,
            message: `ยอดเยี่ยม! ตอบถูกต้อง รับ +${data.exp_awarded ?? activeCheckpoint.exp_reward} EXP`,
            explanation:
              data.explanation_latex ?? activeCheckpoint.explanation_latex,
            expAwarded: data.exp_awarded ?? activeCheckpoint.exp_reward,
          });
        } else {
          setFeedback({
            correct: false,
            message: data.message ?? "ยังไม่ถูกต้อง ลองคิดใหม่อีกครั้งนะ!",
          });
        }
      } else {
        // โหมดพรีวิวของคุณครู (ตรวจฝั่ง client ไม่ต้องบวก EXP)
        const isCorrect = selectedChoice === activeCheckpoint.correct_index;
        if (isCorrect) {
          setCompletedIds((prev) =>
            prev.includes(activeCheckpoint.id)
              ? prev
              : [...prev, activeCheckpoint.id]
          );
          setFeedback({
            correct: true,
            message: `ตอบถูกต้อง! (โหมดพรีวิวครู — นักเรียนจะได้รับ +${activeCheckpoint.exp_reward} EXP)`,
            explanation: activeCheckpoint.explanation_latex,
          });
        } else {
          setFeedback({
            correct: false,
            message: "คำตอบยังไม่ถูกต้อง ลองเลือกตัวเลือกใหม่อีกครั้ง",
          });
        }
      }
    } finally {
      setSubmitting(false);
    }
  }

  function handleResumeVideo() {
    setActiveCheckpoint(null);
    setSelectedChoice(null);
    setFeedback(null);
    try {
      playerRef.current?.playVideo();
    } catch {
      // Ignore if no video
    }
  }

  function handleJumpToCheckpoint(cp: VideoCheckpointItem) {
    if (playerRef.current && playerReady) {
      triggeredIdsRef.current.add(cp.id);
      try {
        playerRef.current.seekTo(cp.time_sec, true);
        playerRef.current.pauseVideo();
      } catch {
        // Ignore
      }
    }
    openCheckpoint(cp);
  }

  const choiceLabels = ["ก", "ข", "ค", "ง"];

  return (
    <div className="space-y-4">
      {/* Video Container */}
      <div className="relative overflow-hidden rounded-2xl border border-border bg-slate-950 shadow-sm">
        {videoId ? (
          <div className="aspect-video w-full">
            <div id={containerId} className="h-full w-full" />
          </div>
        ) : (
          <div className="flex aspect-video w-full flex-col items-center justify-center gap-3 bg-surface-muted p-6 text-center">
            <VideoOff className="h-10 w-10 text-muted" aria-hidden="true" />
            <div>
              <p className="font-heading text-base font-semibold text-foreground">
                ยังไม่ได้เพิ่มลิงก์วิดีโอ YouTube สำหรับบทเรียนนี้
              </p>
              <p className="mt-1 text-xs text-muted">
                คุณครูสามารถใส่ลิงก์ YouTube (Unlisted) ได้ที่หน้า Admin
                /admin/curriculum
              </p>
            </div>
            {checkpoints.length > 0 ? (
              <button
                type="button"
                onClick={() => openCheckpoint(checkpoints[0])}
                className="inline-flex items-center gap-1.5 rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-white hover:bg-accent-hover cursor-pointer"
              >
                <HelpCircle className="h-4 w-4" />
                ทดลองทำคำถาม Checkpoint ({checkpoints.length} ข้อ)
              </button>
            ) : null}
          </div>
        )}

        {/* Interactive Checkpoint Overlay Modal */}
        {activeCheckpoint ? (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="คำถามเช็กความเข้าใจระหว่างบทเรียน"
            className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/85 p-3 backdrop-blur-xs sm:absolute sm:z-20 sm:p-6"
          >
            <div className="my-auto max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-border bg-surface p-4 shadow-xl sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-3 py-1 text-xs font-semibold text-accent">
                  <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  Interactive Checkpoint • {formatSeconds(activeCheckpoint.time_sec)}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-xs font-semibold text-amber-800 dark:text-amber-300">
                  <Award className="h-3.5 w-3.5" aria-hidden="true" />+
                  {activeCheckpoint.exp_reward} EXP
                </span>
              </div>

              <div className="mt-4 text-base font-medium text-foreground">
                <MathRenderer content={activeCheckpoint.question_latex} />
              </div>

              <div className="mt-4 grid gap-2">
                {activeCheckpoint.choices.map((choice, idx) => {
                  const isSelected = selectedChoice === idx;
                  const disabled = Boolean(feedback?.correct);
                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={disabled}
                      onClick={() => setSelectedChoice(idx)}
                      className={`flex items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left text-sm transition-colors cursor-pointer disabled:cursor-default ${
                        isSelected
                          ? "border-accent bg-accent-soft/70 text-foreground"
                          : "border-border bg-background text-foreground hover:border-accent/40 hover:bg-surface-muted"
                      }`}
                    >
                      <span
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-xs font-bold ${
                          isSelected
                            ? "bg-accent text-white"
                            : "bg-surface-muted text-muted"
                        }`}
                      >
                        {choiceLabels[idx] ?? idx + 1}
                      </span>
                      <MathRenderer content={choice} className="text-sm" />
                    </button>
                  );
                })}
              </div>

              {feedback ? (
                <div
                  className={`mt-4 rounded-xl border p-3.5 text-sm ${
                    feedback.correct
                      ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300"
                      : "border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-300"
                  }`}
                >
                  <div className="flex items-center gap-2 font-semibold">
                    {feedback.correct ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                    ) : (
                      <XCircle className="h-4 w-4 shrink-0" />
                    )}
                    <span>{feedback.message}</span>
                  </div>
                  {feedback.explanation ? (
                    <div className="mt-2 border-t border-emerald-500/20 pt-2 text-xs">
                      <MathRenderer content={feedback.explanation} />
                    </div>
                  ) : null}
                </div>
              ) : null}

              <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={handleResumeVideo}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-3.5 py-2 text-xs font-medium text-muted hover:text-foreground cursor-pointer"
                >
                  <SkipForward className="h-3.5 w-3.5" aria-hidden="true" />
                  ข้ามไปดูคลิปต่อ
                </button>

                {feedback?.correct ? (
                  <button
                    type="button"
                    onClick={handleResumeVideo}
                    className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                  >
                    <Play className="h-4 w-4" aria-hidden="true" />
                    เรียนต่อ
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={selectedChoice === null || submitting}
                    onClick={handleSubmitAnswer}
                    className="inline-flex items-center gap-2 rounded-xl bg-accent px-5 py-2 text-sm font-semibold text-white hover:bg-accent-hover disabled:opacity-50 cursor-pointer"
                  >
                    {submitting ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <CheckCircle2 className="h-4 w-4" />
                    )}
                    ส่งคำตอบ
                  </button>
                )}
              </div>
            </div>
          </div>
        ) : null}
      </div>

      {/* Checkpoint Timeline Bar */}
      {checkpoints.length > 0 ? (
        <div className="rounded-2xl border border-border bg-surface p-4 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">
              จุดคำถามเช็กความเข้าใจ (Interactive Video Checkpoints) — ผ่านแล้ว{" "}
              {completedIds.length}/{checkpoints.length}
            </p>
            <span className="text-xs text-muted">
              คลิปจะหยุดอัตโนมัติเมื่อถึงเวลาที่กำหนด หรือคลิกเพื่อทดสอบได้ทันที
            </span>
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            {checkpoints.map((cp, index) => {
              const isDone = completedIds.includes(cp.id);
              return (
                <button
                  key={cp.id}
                  type="button"
                  onClick={() => handleJumpToCheckpoint(cp)}
                  className={`inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                    isDone
                      ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                      : "border-border bg-background text-foreground hover:border-accent hover:text-accent"
                  }`}
                >
                  {isDone ? (
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <PlayCircle className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                  )}
                  <span>
                    จุดที่ {index + 1} ({formatSeconds(cp.time_sec)})
                  </span>
                  <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] text-amber-800 dark:text-amber-300">
                    +{cp.exp_reward} EXP
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}
