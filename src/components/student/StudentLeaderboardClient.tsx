"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Loader2, ShieldCheck, Trophy, UserRound } from "lucide-react";
import { StudentAvatar } from "./StudentAvatar";

interface LeaderboardEntry {
  rank: number;
  nickname: string;
  has_custom_nickname: boolean;
  avatar_url: string;
  exp_points: number;
  level: number;
  level_title: string;
  is_me: boolean;
}

interface LeaderboardPayload {
  classroom_label: string;
  term_label: string;
  my_rank: number | null;
  entries: LeaderboardEntry[];
}

export function StudentLeaderboardClient() {
  const [data, setData] = useState<LeaderboardPayload | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/student/leaderboard", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((payload) => {
        if (!active || !payload) return;
        setData(payload as LeaderboardPayload);
      })
      .finally(() => {
        if (active) setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, []);

  if (!loaded) {
    return (
      <div className="rounded-2xl border border-border bg-surface p-10 text-center text-sm text-muted">
        <Loader2 className="mx-auto mb-2 h-6 w-6 animate-spin text-accent" />
        กำลังโหลดอันดับคะแนน EXP ประจำห้อง...
      </div>
    );
  }

  const entries = data?.entries ?? [];
  const top3 = entries.slice(0, 3);

  return (
    <div className="space-y-6">
      {/* PDPA Privacy Notice */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-900 dark:text-emerald-200">
        <div className="flex items-start gap-2.5">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <p className="font-semibold">
              Leaderboard รายห้อง {data?.classroom_label ?? "-"} (ปลอดภัยตามหลัก PDPA)
            </p>
            <p className="mt-0.5 text-xs opacity-90">
              แสดงเฉพาะเพื่อนในห้องเดียวกันด้วย <strong>ชื่อเล่นและอวตาร</strong> เท่านั้น (ไม่แสดงชื่อจริงหรือคะแนน ปพ.5)
            </p>
          </div>
        </div>

        <Link
          href="/profile"
          className="inline-flex items-center gap-1.5 rounded-xl bg-surface px-3.5 py-2 text-xs font-semibold text-foreground shadow-xs hover:bg-surface-muted"
        >
          <UserRound className="h-3.5 w-3.5 text-accent" />
          ตั้งชื่อเล่น / เปลี่ยนอวตาร
        </Link>
      </div>

      {/* Top 3 Podium */}
      {top3.length > 0 ? (
        <div className="grid gap-4 sm:grid-cols-3">
          {top3.map((item) => {
            const medal = item.rank === 1 ? "🥇" : item.rank === 2 ? "🥈" : "🥉";
            return (
              <div
                key={`${item.rank}-${item.nickname}`}
                className={`rounded-2xl border p-5 text-center shadow-xs ${
                  item.rank === 1
                    ? "border-amber-500/50 bg-amber-500/10"
                    : item.rank === 2
                      ? "border-slate-400/50 bg-surface"
                      : "border-orange-500/40 bg-orange-500/5"
                } ${item.is_me ? "ring-2 ring-accent" : ""}`}
              >
                <span className="text-3xl">{medal}</span>
                <div className="mt-2 flex justify-center">
                  <StudentAvatar
                    avatarUrl={item.avatar_url}
                    alt={item.nickname}
                    size="lg"
                  />
                </div>
                <p className="mt-3 font-heading text-base font-bold text-foreground">
                  {item.nickname}{" "}
                  {item.is_me ? (
                    <span className="rounded-full bg-accent px-2 py-0.5 text-[10px] font-bold text-white">
                      คุณ
                    </span>
                  ) : null}
                </p>
                <p className="text-xs text-muted">
                  Lv.{item.level} • {item.level_title}
                </p>
                <p className="mt-2 font-mono text-lg font-extrabold text-accent">
                  {item.exp_points.toLocaleString("th-TH")} EXP
                </p>
              </div>
            );
          })}
        </div>
      ) : null}

      {/* Full Room Ranking Table */}
      <section className="overflow-hidden rounded-2xl border border-border bg-surface shadow-xs">
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <h2 className="flex items-center gap-2 font-heading text-lg font-bold text-foreground">
            <Trophy className="h-5 w-5 text-amber-500" />
            อันดับทั้งหมดในห้อง {data?.classroom_label ?? "-"} ({entries.length} คน)
          </h2>
          {data?.my_rank ? (
            <span className="rounded-full bg-accent-soft px-3 py-1 text-xs font-bold text-accent">
              อันดับของคุณ: #{data.my_rank}
            </span>
          ) : null}
        </div>

        <div className="divide-y divide-border">
          {entries.length === 0 ? (
            <p className="p-8 text-center text-sm text-muted">
              ยังไม่มีข้อมูลอันดับในห้องเรียนนี้
            </p>
          ) : (
            entries.map((item) => (
              <div
                key={item.rank}
                className={`flex items-center justify-between gap-4 px-5 py-3.5 transition-colors ${
                  item.is_me ? "bg-accent-soft/50" : "hover:bg-surface-muted/40"
                }`}
              >
                <div className="flex items-center gap-3.5">
                  <span
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl font-mono text-sm font-bold ${
                      item.rank === 1
                        ? "bg-amber-500/20 text-amber-700 dark:text-amber-300"
                        : item.rank === 2
                          ? "bg-slate-300/40 text-slate-700 dark:text-slate-200"
                          : item.rank === 3
                            ? "bg-orange-500/20 text-orange-700 dark:text-orange-300"
                            : "bg-surface-muted text-muted"
                    }`}
                  >
                    {item.rank}
                  </span>

                  <StudentAvatar
                    avatarUrl={item.avatar_url}
                    alt={item.nickname}
                    size="md"
                  />

                  <div>
                    <p className="font-heading text-sm font-bold text-foreground">
                      {item.nickname}{" "}
                      {item.is_me ? (
                        <span className="ml-1 rounded-full bg-accent px-2 py-0.5 text-[10px] font-bold text-white">
                          คุณ
                        </span>
                      ) : null}
                    </p>
                    <p className="text-xs text-muted">
                      Lv.{item.level} • {item.level_title}
                    </p>
                  </div>
                </div>

                <span className="font-mono text-sm font-bold text-accent sm:text-base">
                  {item.exp_points.toLocaleString("th-TH")} EXP
                </span>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
