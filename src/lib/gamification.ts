export interface AvatarPreset {
  key: string;
  label: string;
  emoji: string;
  bgClass: string;
}

export const AVATAR_PRESETS: AvatarPreset[] = [
  { key: "preset:owl", label: "นกฮูกนักคิด", emoji: "🦉", bgClass: "bg-indigo-100 dark:bg-indigo-900/50" },
  { key: "preset:cat", label: "แมวน้อยแคลคูลัส", emoji: "🐱", bgClass: "bg-amber-100 dark:bg-amber-900/50" },
  { key: "preset:fox", label: "จิ้งจอกเรขาคณิต", emoji: "🦊", bgClass: "bg-orange-100 dark:bg-orange-900/50" },
  { key: "preset:rocket", label: "จรวดพาราโบลา", emoji: "🚀", bgClass: "bg-sky-100 dark:bg-sky-900/50" },
  { key: "preset:panda", label: "แพนด้าสถิติ", emoji: "🐼", bgClass: "bg-slate-200 dark:bg-slate-800" },
  { key: "preset:unicorn", label: "ยูนิคอร์นเวกเตอร์", emoji: "🦄", bgClass: "bg-pink-100 dark:bg-pink-900/50" },
  { key: "preset:dragon", label: "มังกรพีชคณิต", emoji: "🐲", bgClass: "bg-emerald-100 dark:bg-emerald-900/50" },
  { key: "preset:astronaut", label: "นักบินอวกาศ", emoji: "🧑‍🚀", bgClass: "bg-violet-100 dark:bg-violet-900/50" },
  { key: "preset:dolphin", label: "โลมาความน่าจะเป็น", emoji: "🐬", bgClass: "bg-cyan-100 dark:bg-cyan-900/50" },
  { key: "preset:star", label: "ดาวคณิตศาสตร์", emoji: "⭐", bgClass: "bg-yellow-100 dark:bg-yellow-900/50" },
];

export const AVATAR_PRESET_MAP = new Map(
  AVATAR_PRESETS.map((preset) => [preset.key, preset])
);

export const DEFAULT_AVATAR_KEY = "preset:owl";

export interface LevelInfo {
  level: number;
  title: string;
  currentExp: number;
  levelMinExp: number;
  nextLevelExp: number;
  progressPercent: number;
  expToNext: number;
}

const LEVEL_TITLES = [
  "นักสำรวจตัวเลข",
  "ผู้ฝึกหัดพีชคณิต",
  "นักสืบสมการ",
  "จอมยุทธ์เรขาคณิต",
  "นักวิเคราะห์ข้อมูล",
  "ปรมาจารย์ฟังก์ชัน",
  "ผู้พิชิตสถิติ",
  "เซียนคณิตศาสตร์",
  "ตำนานห้องเรียน",
  "แชมป์คณิตศาสตร์ Byครูลัยลา",
];

/**
 * คำนวณเลเวลและแถบความก้าวหน้าจาก EXP (ทุก 100 EXP = 1 เลเวล)
 */
export function computeLevelInfo(expPoints: number): LevelInfo {
  const safeExp = Math.max(0, Math.floor(Number(expPoints) || 0));
  const perLevel = 100;
  const level = Math.floor(safeExp / perLevel) + 1;
  const levelMinExp = (level - 1) * perLevel;
  const nextLevelExp = level * perLevel;
  const inLevel = safeExp - levelMinExp;
  const progressPercent = Math.min(100, Math.round((inLevel / perLevel) * 100));
  const title =
    LEVEL_TITLES[Math.min(LEVEL_TITLES.length - 1, level - 1)] ??
    "นักสำรวจตัวเลข";

  return {
    level,
    title,
    currentExp: safeExp,
    levelMinExp,
    nextLevelExp,
    progressPercent,
    expToNext: Math.max(0, nextLevelExp - safeExp),
  };
}

export interface StudentBadgeStats {
  expPoints: number;
  totalExamsTaken: number;
  totalGradedExams: number;
  hasPerfectScore: boolean;
  hasFairPlayStreak: boolean; // สอบโดยไม่สลับแท็บเลย (0 ครั้ง)
  approvedRewardsCount: number;
}

export interface BadgeItem {
  id: string;
  icon: string;
  title: string;
  description: string;
  earned: boolean;
}

export function computeStudentBadges(stats: StudentBadgeStats): BadgeItem[] {
  return [
    {
      id: "starter",
      icon: "🌱",
      title: "ก้าวแรกสู่โลกคณิต",
      description: "เริ่มต้นสะสมแต้ม EXP อย่างน้อย 10 แต้ม",
      earned: stats.expPoints >= 10,
    },
    {
      id: "first-exam",
      icon: "📝",
      title: "นักสู้สนามสอบ",
      description: "ส่งแบบทดสอบ Pre-test หรือ Post-test สำเร็จครั้งแรก",
      earned: stats.totalExamsTaken >= 1,
    },
    {
      id: "consistent",
      icon: "🔥",
      title: "ขยันฝึกฝนต่อเนื่อง",
      description: "ทำแบบทดสอบครบอย่างน้อย 3 รอบ",
      earned: stats.totalExamsTaken >= 3,
    },
    {
      id: "fair-play",
      icon: "🛡️",
      title: "ซื่อสัตย์ไร้ที่ติ",
      description: "เข้าสอบโดยไม่สลับหน้าจอเลยแม้แต่ครั้งเดียว",
      earned: stats.hasFairPlayStreak,
    },
    {
      id: "exp-100",
      icon: "⚡",
      title: "แตะระดับเลเวล 2",
      description: "สะสมคะแนน EXP ครบ 100 แต้มขึ้นไป",
      earned: stats.expPoints >= 100,
    },
    {
      id: "perfect",
      icon: "🏆",
      title: "คะแนนเต็มร้อย",
      description: "ทำคะแนนเต็มได้ในแบบทดสอบอย่างน้อย 1 ชุด",
      earned: stats.hasPerfectScore,
    },
    {
      id: "reward-hunter",
      icon: "🎁",
      title: "นักแลกสิทธิ์ตัวจริง",
      description: "แลกสิทธิ์ในร้านค้ารางวัลสำเร็จแล้วอย่างน้อย 1 ครั้ง",
      earned: stats.approvedRewardsCount >= 1,
    },
    {
      id: "exp-300",
      icon: "👑",
      title: "ดาวเด่นคณิตศาสตร์",
      description: "สะสมคะแนน EXP ครบ 300 แต้มขึ้นไป",
      earned: stats.expPoints >= 300,
    },
  ];
}

export function getDisplayNickname(
  nickname: string | null | undefined,
  fallbackRank?: number
): string {
  const cleaned = (nickname ?? "").trim();
  if (cleaned) return cleaned;
  return fallbackRank ? `นักคณิต #${fallbackRank}` : "นักเรียนไม่ระบุชื่อเล่น";
}
