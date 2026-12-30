import type { ContentByLevelJson } from "@/lib/difficulty";

export type SubjectType = "basic" | "additional";

export interface ExtraVideoItem {
  title: string;
  url: string;
}

export interface VideoCheckpointItem {
  id: string;
  time_sec: number;
  question_latex: string;
  choices: string[];
  correct_index: number;
  explanation_latex?: string;
  exp_reward: number;
}

export interface SubjectRecord {
  id: string;
  grade_level: number;
  subject_type: SubjectType;
  code: string;
  name: string;
  created_at?: string;
}

export interface ObecIndicatorRecord {
  id: string;
  subject_id: string;
  indicator_code: string;
  description: string;
  created_at?: string;
}

export interface LessonRecord {
  id: string;
  subject_id: string;
  indicator_id: string | null;
  chapter_no: number;
  title: string;
  youtube_url: string | null;
  extra_videos_json: ExtraVideoItem[];
  checkpoints_json: VideoCheckpointItem[];
  content_by_level_json?: ContentByLevelJson;
  desmos_url: string | null;
  drive_pdf_url: string | null;
  notebooklm_audio_url: string | null;
  gem_tutor_url: string | null;
  is_published: boolean;
  created_at?: string;
  updated_at?: string;
  indicator?: ObecIndicatorRecord | null;
  subject?: SubjectRecord | null;
}

export function formatSubjectType(type: SubjectType): string {
  return type === "basic" ? "รายวิชาพื้นฐาน" : "รายวิชาเพิ่มเติม";
}

export function formatSeconds(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function extractYouTubeVideoId(url?: string | null): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;

  // รองรับกรณีวาง Video ID 11 ตัวอักษรโดยตรง
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) {
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.replace(/^www\./, "").toLowerCase();

    if (host === "youtu.be") {
      const id = parsed.pathname.split("/").filter(Boolean)[0];
      return id && /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
    }

    if (
      host === "youtube.com" ||
      host === "m.youtube.com" ||
      host === "youtube-nocookie.com"
    ) {
      const vParam = parsed.searchParams.get("v");
      if (vParam && /^[a-zA-Z0-9_-]{11}$/.test(vParam)) {
        return vParam;
      }

      const segments = parsed.pathname.split("/").filter(Boolean);
      if (
        segments.length >= 2 &&
        ["embed", "shorts", "live", "v"].includes(segments[0])
      ) {
        const candidate = segments[1];
        return /^[a-zA-Z0-9_-]{11}$/.test(candidate) ? candidate : null;
      }
    }
  } catch {
    return null;
  }

  return null;
}

export function toSafeHttpUrl(url?: string | null): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * แปลงลิงก์ Desmos / GeoGebra ให้อยู่ในรูปแบบที่ปลอดภัยและฝัง iframe ได้สะดวก
 */
export function toSafeGraphEmbedUrl(url?: string | null): string | null {
  const safe = toSafeHttpUrl(url);
  if (!safe) return null;

  try {
    const parsed = new URL(safe);
    const host = parsed.hostname.toLowerCase();

    if (host.endsWith("desmos.com")) {
      if (
        parsed.pathname.startsWith("/calculator/") &&
        !parsed.searchParams.has("embed")
      ) {
        parsed.searchParams.set("embed", "");
      }
      return parsed.toString();
    }

    if (host.endsWith("geogebra.org")) {
      if (parsed.pathname.startsWith("/m/")) {
        const materialId = parsed.pathname.split("/").filter(Boolean)[1];
        if (materialId) {
          return `https://www.geogebra.org/material/iframe/id/${encodeURIComponent(materialId)}`;
        }
      }
      return parsed.toString();
    }

    return parsed.toString();
  } catch {
    return null;
  }
}

/**
 * ตรวจสอบว่า URL ของเสียง NotebookLM เป็นไฟล์เสียงตรง (.mp3/.wav/.m4a/.ogg)
 * หรือ Google Drive preview ที่เล่นในหน้าเว็บได้หรือไม่
 */
export function getAudioEmbedInfo(url?: string | null): {
  safeUrl: string;
  kind: "audio" | "iframe" | "link";
  embedUrl?: string;
} | null {
  const safeUrl = toSafeHttpUrl(url);
  if (!safeUrl) return null;

  try {
    const parsed = new URL(safeUrl);
    const pathnameLower = parsed.pathname.toLowerCase();

    if (/\.(mp3|wav|m4a|ogg|aac|opus)$/.test(pathnameLower)) {
      return { safeUrl, kind: "audio", embedUrl: safeUrl };
    }

    // Google Drive file link -> /preview iframe
    if (parsed.hostname.includes("drive.google.com")) {
      const match = parsed.pathname.match(/\/file\/d\/([^/]+)/);
      if (match?.[1]) {
        return {
          safeUrl,
          kind: "iframe",
          embedUrl: `https://drive.google.com/file/d/${match[1]}/preview`,
        };
      }
    }

    return { safeUrl, kind: "link" };
  } catch {
    return null;
  }
}

export function parseExtraVideos(raw: unknown): ExtraVideoItem[] {
  if (!Array.isArray(raw)) return [];
  const items: ExtraVideoItem[] = [];

  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const record = item as Record<string, unknown>;
    const title = typeof record.title === "string" ? record.title.trim() : "";
    const url = typeof record.url === "string" ? record.url.trim() : "";
    if (title && url) {
      items.push({ title, url });
    }
  }
  return items;
}

export function parseCheckpoints(raw: unknown): VideoCheckpointItem[] {
  if (!Array.isArray(raw)) return [];
  const items: VideoCheckpointItem[] = [];

  raw.forEach((item, index) => {
    if (!item || typeof item !== "object") return;
    const record = item as Record<string, unknown>;
    const timeSec = Number(record.time_sec);
    const questionLatex =
      typeof record.question_latex === "string"
        ? record.question_latex.trim()
        : "";
    const choices = Array.isArray(record.choices)
      ? record.choices
          .map((c) => (typeof c === "string" ? c.trim() : String(c ?? "").trim()))
          .filter(Boolean)
      : [];
    const correctIndex = Number(record.correct_index);
    const expRewardRaw = Number(record.exp_reward);

    if (
      !Number.isFinite(timeSec) ||
      timeSec < 0 ||
      !questionLatex ||
      choices.length < 2 ||
      !Number.isInteger(correctIndex) ||
      correctIndex < 0 ||
      correctIndex >= choices.length
    ) {
      return;
    }

    items.push({
      id:
        typeof record.id === "string" && record.id.trim()
          ? record.id.trim()
          : `cp-${index + 1}-${Math.floor(timeSec)}`,
      time_sec: Math.floor(timeSec),
      question_latex: questionLatex,
      choices,
      correct_index: correctIndex,
      explanation_latex:
        typeof record.explanation_latex === "string" &&
        record.explanation_latex.trim()
          ? record.explanation_latex.trim()
          : undefined,
      exp_reward:
        Number.isFinite(expRewardRaw) && expRewardRaw > 0
          ? Math.min(50, Math.floor(expRewardRaw))
          : 10,
    });
  });

  return items.sort((a, b) => a.time_sec - b.time_sec);
}
