"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  History,
  Loader2,
  Save,
  Sparkles,
  UserRound,
} from "lucide-react";
import {
  AVATAR_PRESETS,
  type BadgeItem,
  type LevelInfo,
} from "@/lib/gamification";
import { StudentAvatar } from "./StudentAvatar";

interface ProfilePayload {
  profile: {
    id: string;
    student_code: string;
    full_name: string;
    nickname: string;
    avatar_url: string;
    exp_points: number;
    classroom_label: string;
    term_label: string;
  };
  level_info: LevelInfo;
  badges: BadgeItem[];
  history: Array<{
    attempt_id: string;
    session_id: string;
    attempt_no: number;
    status: string;
    total_score: number;
    max_points: number;
    tab_switch_count: number;
    submitted_at: string | null;
    exam_type: "pre" | "post";
    exam_title: string;
    lesson_title: string;
    subject_code: string;
    classroom_label: string;
    term_label: string;
  }>;
}

export function StudentProfileClient() {
  const [data, setData] = useState<ProfilePayload | null>(null);
  const [loaded, setLoaded] = useState(false);

  const [nickname, setNickname] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("preset:owl");
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const showNotice = useCallback((type: "success" | "error", text: string) => {
    setNotice({ type, text });
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/student/profile", { cache: "no-store" })
      .then((res) => res.json().then((json) => ({ ok: res.ok, json })))
      .then(({ ok, json }) => {
        if (!active) return;
        if (!ok) {
          showNotice(
            "error",
            (json as { error?: string }).error ?? "โหลดข้อมูลโปรไฟล์ไม่สำเร็จ"
          );
          return;
        }
        const payload = json as ProfilePayload;
        setData(payload);
        setNickname(payload.profile.nickname);
        setAvatarUrl(payload.profile.avatar_url);
      })
      .catch(() => {
        if (active) showNotice("error", "ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้");
      })
      .finally(() => {
        if (active) setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, [showNotice]);

  async function handleSaveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setNotice(null);
    try {
      const res = await fetch("/api/student/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nickname: nickname.trim(), avatar_url: avatarUrl }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        nickname?: string;
        avatar_url?: string;
        error?: string;
      };
      if (!res.ok || !json.ok) {
        showNotice("error", json.error ?? "บันทึกโปรไฟล์ไม่สำเร็จ");
        return;
      }
      setData((prev) =>
        prev
          ? {
              ...prev,
              profile: {
                ...prev.profile,
                nickname: json.nickname ?? nickname.trim(),
                avatar_url: json.avatar_url ?? avatarUrl,
              },
            }
          : prev
      );
      showNotice(
        "success",
        "บันทึกชื่อเล่นและอวตารเรียบร้อยแล้ว (ชื่อเล่นนี้จะใช้แสดงบน Leaderboard เพื่อความเป็นส่วนตัว)"
      );
    } finally {
      setSaving(false);
    }
  }

  if (!loaded) {
    return (
      <div className="rounded-2xl border border-border bg-surface p-10 text-center text-sm text-muted">
        <Loader2 className="mx-auto mb-2 h-6 w-6 animate-spin text-accent" />
        กำลังโหลดโปรไฟล์และประวัติคะแนน...
      </div>
    );
  }

  if (!data) {
    return (
      <div className="rounded-2xl border border-red-500/30 bg-red-500/10 p-6 text-center text-sm text-red-700 dark:text-red-300">
        {notice?.text ?? "ไม่สามารถโหลดข้อมูลโปรไฟล์ได้"}
      </div>
    );
  }

  const level = data.level_info;
  const earnedBadgesCount = data.badges.filter((b) => b.earned).length;

  return (
    <div className="space-y-6">
      {notice ? (
        <div
          role="status"
          className={`flex items-start gap-2.5 rounded-xl border p-4 text-sm ${
            notice.type === "success"
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300"
              : "border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-300"
          }`}
        >
          {notice.type === "success" ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          ) : (
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          )}
          <span>{notice.text}</span>
        </div>
      ) : null}

      {/* Top Grid: Level/EXP Card + Edit Nickname/Avatar */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* EXP & Level Card */}
        <section className="rounded-2xl border border-border bg-surface p-6 shadow-xs lg:col-span-5">
          <div className="flex items-center gap-4">
            <StudentAvatar
              avatarUrl={avatarUrl}
              alt="อวตารของคุณ"
              size="xl"
            />
            <div>
              <span className="inline-flex items-center gap-1 rounded-full bg-accent-soft px-3 py-0.5 text-xs font-bold text-accent">
                Level {level.level} • {level.title}
              </span>
              <h2 className="mt-1.5 font-heading text-xl font-bold text-foreground">
                {nickname.trim() || data.profile.full_name}
              </h2>
              <p className="text-xs text-muted">
                {data.profile.classroom_label} • เทอม {data.profile.term_label}
              </p>
            </div>
          </div>

          <div className="mt-6 space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
                <Award className="h-4 w-4 text-amber-500" />
                {level.currentExp.toLocaleString("th-TH")} EXP
              </span>
              <span className="text-xs text-muted">
                อีก {level.expToNext} EXP ขึ้นเลเวล {level.level + 1}
              </span>
            </div>

            <div className="h-3.5 w-full overflow-hidden rounded-full bg-surface-muted">
              <div
                className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-purple-500 transition-all"
                style={{ width: `${level.progressPercent}%` }}
              />
            </div>

            <div className="flex justify-between text-[11px] font-mono text-muted">
              <span>{level.levelMinExp} EXP</span>
              <span>{level.progressPercent}%</span>
              <span>{level.nextLevelExp} EXP</span>
            </div>
          </div>
        </section>

        {/* Edit Nickname & Avatar */}
        <section className="rounded-2xl border border-border bg-surface p-6 shadow-xs lg:col-span-7">
          <h2 className="flex items-center gap-2 font-heading text-lg font-bold text-foreground">
            <UserRound className="h-5 w-5 text-accent" />
            ตั้งค่าชื่อเล่นและอวตาร (สำหรับ Leaderboard รายห้อง)
          </h2>
          <p className="mt-1 text-xs text-muted">
            เพื่อความเป็นส่วนตัวตามหลัก PDPA หน้า Leaderboard จะแสดงเฉพาะชื่อเล่นและอวตารเท่านั้น (ไม่แสดงชื่อจริง)
          </p>

          <form onSubmit={handleSaveProfile} className="mt-4 space-y-4">
            <div>
              <label
                htmlFor="profile-nickname"
                className="mb-1.5 block text-xs font-semibold text-foreground"
              >
                ชื่อเล่นที่ใช้แสดงในห้อง (สูงสุด 24 ตัวอักษร)
              </label>
              <input
                id="profile-nickname"
                type="text"
                maxLength={24}
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                placeholder="เช่น พี่เสือม.2, น้องสมการ"
                className="w-full max-w-sm rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground focus:border-accent focus:outline-none"
              />
            </div>

            <div>
              <p className="mb-2 text-xs font-semibold text-foreground">
                เลือกอวตารประจำตัว
              </p>
              <div className="grid grid-cols-5 gap-2.5 sm:grid-cols-10">
                {AVATAR_PRESETS.map((preset) => {
                  const selected = avatarUrl === preset.key;
                  return (
                    <button
                      key={preset.key}
                      type="button"
                      title={preset.label}
                      onClick={() => setAvatarUrl(preset.key)}
                      className={`flex h-11 w-11 items-center justify-center rounded-xl border-2 text-2xl transition-transform cursor-pointer ${preset.bgClass} ${
                        selected
                          ? "scale-105 border-accent ring-2 ring-accent/30"
                          : "border-transparent hover:scale-105"
                      }`}
                    >
                      {preset.emoji}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-white hover:bg-accent-hover disabled:opacity-60 cursor-pointer"
            >
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              บันทึกโปรไฟล์
            </button>
          </form>
        </section>
      </div>

      {/* Badges Section */}
      <section className="rounded-2xl border border-border bg-surface p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 font-heading text-lg font-bold text-foreground">
            <Sparkles className="h-5 w-5 text-amber-500" />
            เหรียญตราความสำเร็จ ({earnedBadgesCount}/{data.badges.length})
          </h2>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {data.badges.map((badge) => (
            <div
              key={badge.id}
              className={`rounded-xl border p-4 transition-colors ${
                badge.earned
                  ? "border-amber-500/40 bg-amber-500/5"
                  : "border-border bg-background opacity-55 grayscale"
              }`}
            >
              <div className="flex items-center gap-2.5">
                <span className="text-2xl">{badge.icon}</span>
                <div>
                  <p className="font-heading text-sm font-bold text-foreground">
                    {badge.title}
                  </p>
                  <p className="text-[11px] text-amber-700 dark:text-amber-300 font-semibold">
                    {badge.earned ? "ปลดล็อกแล้ว" : "ยังไม่ปลดล็อก"}
                  </p>
                </div>
              </div>
              <p className="mt-2 text-xs text-muted">{badge.description}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Cross-Year Exam Score History */}
      <section className="rounded-2xl border border-border bg-surface p-6 shadow-xs">
        <h2 className="flex items-center gap-2 font-heading text-lg font-bold text-foreground">
          <History className="h-5 w-5 text-accent" />
          ประวัติคะแนนย้อนหลังของคุณข้ามปีการศึกษา ({data.history.length} รอบ)
        </h2>

        <div className="mt-4 overflow-x-auto rounded-xl border border-border">
          {data.history.length === 0 ? (
            <p className="p-8 text-center text-sm text-muted">
              ยังไม่มีประวัติการเข้าทำข้อสอบ
            </p>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="bg-surface-muted text-xs font-semibold text-muted">
                <tr>
                  <th className="px-4 py-3">เทอม/ปี</th>
                  <th className="px-4 py-3">ห้อง / รายวิชา</th>
                  <th className="px-4 py-3">ชุดข้อสอบ</th>
                  <th className="px-4 py-3">รอบที่</th>
                  <th className="px-4 py-3">สถานะ</th>
                  <th className="px-4 py-3 text-right">คะแนนที่ได้</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border bg-surface">
                {data.history.map((h) => (
                  <tr key={h.attempt_id}>
                    <td className="px-4 py-3 font-medium text-foreground">
                      {h.term_label}
                    </td>
                    <td className="px-4 py-3 text-xs text-muted">
                      <span className="font-semibold text-foreground">
                        {h.classroom_label}
                      </span>{" "}
                      • {h.subject_code}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`mr-1.5 rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                          h.exam_type === "post"
                            ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                            : "bg-sky-500/15 text-sky-700 dark:text-sky-300"
                        }`}
                      >
                        {h.exam_type === "post" ? "Post" : "Pre"}
                      </span>
                      <span className="font-medium text-foreground">
                        {h.exam_title}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-muted">
                      รอบ {h.attempt_no}
                    </td>
                    <td className="px-4 py-3 text-xs">
                      {h.status === "graded" ? (
                        <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 font-semibold text-emerald-700 dark:text-emerald-300">
                          ตรวจครบแล้ว
                        </span>
                      ) : h.status === "submitted" ? (
                        <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 font-semibold text-amber-800 dark:text-amber-300">
                          รอตรวจวิธีทำ
                        </span>
                      ) : (
                        <span className="rounded-full bg-sky-500/15 px-2.5 py-0.5 font-semibold text-sky-700 dark:text-sky-300">
                          กำลังทำ
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-bold text-accent">
                      {h.total_score} / {h.max_points}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </div>
  );
}
