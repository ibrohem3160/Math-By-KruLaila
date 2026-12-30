import { shuffleWithSeed } from "@/lib/exam-engine";

export type DifficultyLevel = 1 | 2 | 3;

export interface LevelExampleItem {
  prompt_latex: string;
  solution_latex: string;
}

export interface LevelContentItem {
  title?: string;
  summary_latex: string;
  examples: LevelExampleItem[];
}

export interface ContentByLevelJson {
  level_1?: LevelContentItem;
  level_2?: LevelContentItem;
  level_3?: LevelContentItem;
}

export interface LevelMixJson {
  level_1: number;
  level_2: number;
  level_3: number;
}

export const DIFFICULTY_META: Record<
  DifficultyLevel,
  {
    level: DifficultyLevel;
    shortLabel: string;
    label: string;
    description: string;
    badgeClass: string;
    activeButtonClass: string;
  }
> = {
  1: {
    level: 1,
    shortLabel: "ปูพื้นฐาน",
    label: "ระดับ 1 • ปูพื้นฐาน",
    description: "เน้นความเข้าใจแนวคิดหลัก ทีละขั้น อ่านง่าย",
    badgeClass:
      "border-emerald-500/30 bg-emerald-500/15 text-emerald-800 dark:text-emerald-200",
    activeButtonClass:
      "border-emerald-500 bg-emerald-500 text-white shadow-xs",
  },
  2: {
    level: 2,
    shortLabel: "มาตรฐาน สสวท.",
    label: "ระดับ 2 • มาตรฐาน สสวท.",
    description: "ตรงตามตัวชี้วัดและแบบฝึกหัดหลักสูตร สสวท.",
    badgeClass:
      "border-sky-500/30 bg-sky-500/15 text-sky-800 dark:text-sky-200",
    activeButtonClass: "border-sky-500 bg-sky-500 text-white shadow-xs",
  },
  3: {
    level: 3,
    shortLabel: "ท้าทาย",
    label: "ระดับ 3 • ท้าทาย/ติวสอบ",
    description: "โจทย์ประยุกต์ วิเคราะห์หลายขั้นตอน เตรียมสอบแข่งขัน",
    badgeClass:
      "border-amber-500/30 bg-amber-500/15 text-amber-800 dark:text-amber-200",
    activeButtonClass: "border-amber-500 bg-amber-500 text-white shadow-xs",
  },
};

export function normalizeDifficultyLevel(raw: unknown): DifficultyLevel {
  const num = Number(raw);
  if (num === 1) return 1;
  if (num === 3) return 3;
  return 2;
}

export function getLevelKey(level: DifficultyLevel): keyof ContentByLevelJson {
  if (level === 1) return "level_1";
  if (level === 3) return "level_3";
  return "level_2";
}

function parseSingleLevelContent(raw: unknown): LevelContentItem | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const obj = raw as Record<string, unknown>;
  const title =
    typeof obj.title === "string" && obj.title.trim()
      ? obj.title.trim()
      : undefined;
  const summaryLatex =
    typeof obj.summary_latex === "string"
      ? obj.summary_latex.trim()
      : typeof obj.summary === "string"
        ? obj.summary.trim()
        : "";

  const examplesRaw = Array.isArray(obj.examples) ? obj.examples : [];
  const examples: LevelExampleItem[] = [];
  for (const item of examplesRaw) {
    if (!item || typeof item !== "object") continue;
    const ex = item as Record<string, unknown>;
    const promptLatex =
      typeof ex.prompt_latex === "string"
        ? ex.prompt_latex.trim()
        : typeof ex.prompt === "string"
          ? ex.prompt.trim()
          : "";
    const solutionLatex =
      typeof ex.solution_latex === "string"
        ? ex.solution_latex.trim()
        : typeof ex.solution === "string"
          ? ex.solution.trim()
          : "";
    if (promptLatex || solutionLatex) {
      examples.push({ prompt_latex: promptLatex, solution_latex: solutionLatex });
    }
  }

  if (!summaryLatex && examples.length === 0) return undefined;
  return {
    ...(title ? { title } : {}),
    summary_latex: summaryLatex,
    examples,
  };
}

export function parseContentByLevel(raw: unknown): ContentByLevelJson {
  if (!raw || typeof raw !== "object") return {};
  const obj = raw as Record<string, unknown>;
  const result: ContentByLevelJson = {};
  const l1 = parseSingleLevelContent(obj.level_1);
  const l2 = parseSingleLevelContent(obj.level_2);
  const l3 = parseSingleLevelContent(obj.level_3);
  if (l1) result.level_1 = l1;
  if (l2) result.level_2 = l2;
  if (l3) result.level_3 = l3;
  return result;
}

export function hasAnyLevelContent(content?: ContentByLevelJson | null): boolean {
  if (!content) return false;
  return Boolean(content.level_1 || content.level_2 || content.level_3);
}

export function parseLevelMix(raw: unknown): LevelMixJson | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  const toCount = (v: unknown) => {
    const n = Math.floor(Number(v));
    return Number.isFinite(n) && n > 0 ? Math.min(100, n) : 0;
  };
  const mix: LevelMixJson = {
    level_1: toCount(obj.level_1),
    level_2: toCount(obj.level_2),
    level_3: toCount(obj.level_3),
  };
  if (mix.level_1 + mix.level_2 + mix.level_3 === 0) return null;
  return mix;
}

/**
 * แนะนำระดับความยากจากคะแนน Pre-test ของบทนั้น:
 * - < 50%     -> Level 1 (ปูพื้นฐาน)
 * - 50%–79%   -> Level 2 (มาตรฐาน สสวท.)
 * - >= 80%    -> Level 3 (ท้าทาย/ติวสอบ)
 */
export function recommendDifficultyLevelFromPreTest(
  scorePct: number | null | undefined
): DifficultyLevel | null {
  if (scorePct === null || scorePct === undefined || !Number.isFinite(scorePct)) {
    return null;
  }
  if (scorePct < 50) return 1;
  if (scorePct < 80) return 2;
  return 3;
}

/**
 * เลือกข้อสอบแบบสุ่มตามสัดส่วน level_mix_json อย่างคงที่ตาม seedKey
 * หาก levelMix เป็น null หรือผลรวมเป็น 0 จะคืนข้อสอบทั้งหมดตามเดิม
 */
export function selectQuestionsByLevelMix<
  T extends { difficulty_level?: number | null },
>(questions: T[], levelMix: LevelMixJson | null, seedKey: string): T[] {
  if (!levelMix) return questions;
  const totalWanted = levelMix.level_1 + levelMix.level_2 + levelMix.level_3;
  if (totalWanted <= 0) return questions;

  const picked: T[] = [];
  const levels: Array<{ lvl: DifficultyLevel; want: number }> = [
    { lvl: 1, want: levelMix.level_1 },
    { lvl: 2, want: levelMix.level_2 },
    { lvl: 3, want: levelMix.level_3 },
  ];

  for (const { lvl, want } of levels) {
    if (want <= 0) continue;
    const pool = questions.filter(
      (q) => normalizeDifficultyLevel(q.difficulty_level) === lvl
    );
    const shuffled = shuffleWithSeed(pool, `${seedKey}:lvl${lvl}`);
    picked.push(...shuffled.slice(0, want));
  }

  return picked.length > 0 ? picked : questions;
}

export const SAMPLE_BULK_IMPORT_JSON = {
  subject_code: "ค22102",
  chapter_no: 5,
  title: "บทที่ 5 การแยกตัวประกอบของพหุนามดีกรีสอง",
  is_published: true,
  content_by_level_json: {
    level_1: {
      title: "เข้าใจพื้นฐานการแยกตัวประกอบ",
      summary_latex:
        "พหุนามรูป $x^2 + bx + c$ แยกได้เป็น $(x + p)(x + q)$ เมื่อหาจำนวน $p, q$ ที่ $p + q = b$ และ $p \\cdot q = c$",
      examples: [
        {
          prompt_latex: "จงแยกตัวประกอบของ $x^2 + 5x + 6$",
          solution_latex:
            "หาสองจำนวนที่คูณกันได้ $6$ และบวกกันได้ $5$ คือ $2$ และ $3$ ดังนั้นคำตอบคือ $(x + 2)(x + 3)$",
        },
      ],
    },
    level_2: {
      title: "มาตรฐาน สสวท.: ผลต่างกำลังสอง & กำลังสองสมบูรณ์",
      summary_latex:
        "สูตรสำคัญ:\n- กำลังสองสมบูรณ์: $A^2 \\pm 2AB + B^2 = (A \\pm B)^2$\n- ผลต่างกำลังสอง: $A^2 - B^2 = (A - B)(A + B)$",
      examples: [
        {
          prompt_latex: "จงแยกตัวประกอบของ $4x^2 - 9$",
          solution_latex:
            "จัดรูปเป็น $(2x)^2 - 3^2 = (2x - 3)(2x + 3)$",
        },
      ],
    },
    level_3: {
      title: "ท้าทาย: สัมประสิทธิ์หน้า $x^2$ ไม่เท่ากับ 1",
      summary_latex:
        "สำหรับ $ax^2 + bx + c$ ($a > 1$) ให้หาจำนวน $m, n$ ที่ $m \\cdot n = ac$ และ $m + n = b$ เพื่อแยกพจน์กลางและดึงตัวร่วม",
      examples: [
        {
          prompt_latex: "จงแยกตัวประกอบของ $6x^2 + 11x + 3$",
          solution_latex:
            "ได้ $ac = 18$, เลือก $m = 9, n = 2 \\Rightarrow 6x^2 + 9x + 2x + 3 = 3x(2x + 3) + 1(2x + 3) = (3x + 1)(2x + 3)$",
        },
      ],
    },
  },
  checkpoints_json: [
    {
      id: "cp-demo-1",
      time_sec: 60,
      question_latex: "แยกตัวประกอบของ $x^2 - 16$ ได้ข้อใด",
      choices: ["$(x - 4)^2$", "$(x - 4)(x + 4)$", "$(x + 4)^2$", "$(x - 8)(x + 2)$"],
      correct_index: 1,
      explanation_latex: "ใช้ผลต่างกำลังสอง $x^2 - 4^2 = (x - 4)(x + 4)$",
      exp_reward: 10,
    },
  ],
  exams: [
    {
      exam_type: "post",
      title: "ชุดฝึกแยกตัวประกอบพหุนาม (3 ระดับ)",
      time_limit_min: 20,
      max_attempts: 2,
      level_mix_json: { level_1: 1, level_2: 1, level_3: 1 },
      questions: [
        {
          q_type: "mc",
          difficulty_level: 1,
          points: 1,
          prompt_latex: "แยกตัวประกอบของ $x^2 + {{p+q}}x + {{p*q}}$",
          param_template_json: {
            vars: { p: { min: 1, max: 4 }, q: { min: 5, max: 8 } },
          },
          choices_json: [
            { id: "A", label_latex: "$(x + {{p}})(x + {{q}})$" },
            { id: "B", label_latex: "$(x - {{p}})(x - {{q}})$" },
            { id: "C", label_latex: "$(x + {{p}})(x - {{q}})$" },
            { id: "D", label_latex: "$(x - {{p}})(x + {{q}})$" },
          ],
          answer_key_json: {
            correct_choice_id: "A",
            explanation_latex: "บวกกันได้ ${{p+q}}$ และคูณกันได้ ${{p*q}}$",
          },
        },
        {
          q_type: "fill",
          difficulty_level: 2,
          points: 2,
          prompt_latex: "ถ้า $x^2 + {{2*a}}x + c$ เป็นกำลังสองสมบูรณ์ จงหาค่า $c$",
          param_template_json: {
            vars: { a: { min: 2, max: 7 } },
          },
          answer_key_json: {
            expression: "a*a",
            tolerance: 0.01,
            explanation_latex: "$c = a^2 = {{a*a}}$",
          },
        },
        {
          q_type: "step",
          difficulty_level: 3,
          points: 2,
          prompt_latex:
            "แยกตัวประกอบ ${{a}}x^2 + {{a*c+b}}x + {{b*c}} = ({{a}}x + m)(x + n)$",
          param_template_json: {
            vars: { a: { min: 2, max: 3 }, b: { min: 1, max: 4 }, c: { min: 2, max: 5 } },
          },
          answer_key_json: {
            steps: [
              { id: "s1", label_latex: "ค่า $m$", expression: "b", tolerance: 0.01 },
              { id: "s2", label_latex: "ค่า $n$", expression: "c", tolerance: 0.01 },
            ],
            explanation_latex: "$({{a}}x + {{b}})(x + {{c}})$",
          },
        },
      ],
    },
  ],
};
