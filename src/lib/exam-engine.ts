export type ExamType = "pre" | "post";
export type QuestionType = "mc" | "fill" | "step" | "photo";

export interface ParamRangeSpec {
  min: number;
  max: number;
  step?: number;
  exclude?: number[];
}

export interface ParamTemplate {
  vars?: Record<string, ParamRangeSpec>;
  computed?: Record<string, string>;
}

export interface ChoiceTemplateItem {
  id: string;
  label_latex: string;
}

export interface StepKeyItem {
  id: string;
  label_latex: string;
  expression: string;
  tolerance?: number;
}

export interface AnswerKeyJson {
  // For q_type = "mc"
  correct_choice_id?: string;
  // For q_type = "fill"
  expression?: string;
  tolerance?: number;
  accepted_answers?: string[];
  // For q_type = "step"
  steps?: StepKeyItem[];
  // For q_type = "photo"
  rubric?: string;
  // Optional explanation shown on reveal_answers = true
  explanation_latex?: string;
}

export interface QuestionRecord {
  id: string;
  exam_id: string;
  q_type: QuestionType;
  prompt_latex: string;
  param_template_json: ParamTemplate;
  choices_json: ChoiceTemplateItem[];
  answer_key_json: AnswerKeyJson;
  graph_image_url: string | null;
  points: number;
  sort_order: number;
  difficulty_level?: 1 | 2 | 3;
}

export interface RenderedParamsRecord {
  vars: Record<string, number>;
  question_order: number;
  choice_order?: string[];
}

export interface StudentResponseJson {
  choice_id?: string;
  text?: string;
  steps?: Record<string, string>;
}

export interface RenderedQuestionForStudent {
  question_id: string;
  q_type: QuestionType;
  points: number;
  question_order: number;
  difficulty_level?: 1 | 2 | 3;
  prompt_latex: string;
  graph_image_url: string | null;
  choices: ChoiceTemplateItem[];
  steps: Array<{ id: string; label_latex: string }>;
  saved_response: StudentResponseJson;
  photo_storage_path?: string | null;
  photo_signed_url?: string | null;
}

export interface GradedAnswerReview {
  question_id: string;
  earned_score: number;
  max_points: number;
  is_correct: boolean;
  correct_display: string;
  explanation_latex: string | null;
  step_results?: Array<{
    id: string;
    label_latex: string;
    student_value: string;
    expected_value: string;
    is_correct: boolean;
  }>;
}

// ============================================================================
// 1. Seeded Deterministic PRNG & Fisher-Yates Shuffle
// ============================================================================

export function hashStringToSeed(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffleWithSeed<T>(items: T[], seedKey: string): T[] {
  const result = [...items];
  const rand = createSeededRng(hashStringToSeed(seedKey));
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

// ============================================================================
// 2. Safe Recursive-Descent Math Expression Evaluator (No eval / Function!)
// ============================================================================

type Token =
  | { type: "number"; value: number }
  | { type: "ident"; value: string }
  | { type: "op"; value: string }
  | { type: "paren"; value: "(" | ")" }
  | { type: "comma" };

function tokenizeMath(expr: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;

  while (i < expr.length) {
    const ch = expr[i];
    if (/\s/.test(ch)) {
      i += 1;
      continue;
    }

    if (/[0-9.]/.test(ch)) {
      let numStr = "";
      while (i < expr.length && /[0-9.]/.test(expr[i])) {
        numStr += expr[i];
        i += 1;
      }
      const value = Number(numStr);
      if (!Number.isFinite(value)) {
        throw new Error(`Invalid number "${numStr}"`);
      }
      tokens.push({ type: "number", value });
      continue;
    }

    if (/[a-zA-Z_]/.test(ch)) {
      let ident = "";
      while (i < expr.length && /[a-zA-Z0-9_]/.test(expr[i])) {
        ident += expr[i];
        i += 1;
      }
      tokens.push({ type: "ident", value: ident });
      continue;
    }

    if ("+-*/^".includes(ch)) {
      tokens.push({ type: "op", value: ch });
      i += 1;
      continue;
    }

    if (ch === "(" || ch === ")") {
      tokens.push({ type: "paren", value: ch });
      i += 1;
      continue;
    }

    if (ch === ",") {
      tokens.push({ type: "comma" });
      i += 1;
      continue;
    }

    throw new Error(`Unexpected character "${ch}" in expression`);
  }

  return tokens;
}

const SAFE_FUNCTIONS: Record<string, (...args: number[]) => number> = {
  abs: (x) => Math.abs(x),
  sqrt: (x) => Math.sqrt(x),
  round: (x, digits = 0) => {
    const factor = 10 ** Math.max(0, Math.min(6, Math.floor(digits)));
    return Math.round(x * factor) / factor;
  },
  floor: (x) => Math.floor(x),
  ceil: (x) => Math.ceil(x),
  pow: (x, y) => x ** y,
  min: (...args) => Math.min(...args),
  max: (...args) => Math.max(...args),
};

export function evaluateMathExpr(
  expr: string,
  vars: Record<string, number> = {}
): number | null {
  const trimmed = expr.trim();
  if (!trimmed) return null;

  try {
    const tokens = tokenizeMath(trimmed);
    let pos = 0;

    const peek = () => tokens[pos];
    const consume = () => tokens[pos++];

    function parseExpression(): number {
      let left = parseTerm();
      while (true) {
        const next = peek();
        if (next?.type === "op" && (next.value === "+" || next.value === "-")) {
          consume();
          const right = parseTerm();
          left = next.value === "+" ? left + right : left - right;
        } else {
          break;
        }
      }
      return left;
    }

    function parseTerm(): number {
      let left = parsePower();
      while (true) {
        const next = peek();
        if (next?.type === "op" && (next.value === "*" || next.value === "/")) {
          consume();
          const right = parsePower();
          if (next.value === "/") {
            if (right === 0) throw new Error("Division by zero");
            left = left / right;
          } else {
            left = left * right;
          }
        } else {
          break;
        }
      }
      return left;
    }

    function parsePower(): number {
      const base = parseUnary();
      const next = peek();
      if (next?.type === "op" && next.value === "^") {
        consume();
        const exponent = parsePower();
        return base ** exponent;
      }
      return base;
    }

    function parseUnary(): number {
      const next = peek();
      if (next?.type === "op" && next.value === "-") {
        consume();
        return -parseUnary();
      }
      if (next?.type === "op" && next.value === "+") {
        consume();
        return parseUnary();
      }
      return parsePrimary();
    }

    function parsePrimary(): number {
      const next = peek();
      if (!next) throw new Error("Unexpected end of expression");

      if (next.type === "number") {
        consume();
        return next.value;
      }

      if (next.type === "ident") {
        consume();
        const afterIdent = peek();
        if (afterIdent?.type === "paren" && afterIdent.value === "(") {
          consume(); // "("
          const args: number[] = [];
          const maybeClose = peek();
          if (!(maybeClose?.type === "paren" && maybeClose.value === ")")) {
            args.push(parseExpression());
            while (peek()?.type === "comma") {
              consume();
              args.push(parseExpression());
            }
          }
          const closing = consume();
          if (closing?.type !== "paren" || closing.value !== ")") {
            throw new Error("Missing closing parenthesis");
          }
          const fn = SAFE_FUNCTIONS[next.value.toLowerCase()];
          if (!fn) throw new Error(`Unknown function "${next.value}"`);
          return fn(...args);
        }

        if (next.value in vars) {
          return vars[next.value];
        }
        throw new Error(`Unknown variable "${next.value}"`);
      }

      if (next.type === "paren" && next.value === "(") {
        consume();
        const val = parseExpression();
        const closing = consume();
        if (closing?.type !== "paren" || closing.value !== ")") {
          throw new Error("Missing closing parenthesis");
        }
        return val;
      }

      throw new Error("Invalid syntax in expression");
    }

    const result = parseExpression();
    if (pos !== tokens.length || !Number.isFinite(result)) {
      return null;
    }
    return Math.round(result * 1e9) / 1e9;
  } catch {
    return null;
  }
}

export function formatMathNumber(value: number): string {
  const rounded = Math.round(value * 1e6) / 1e6;
  return Number.isInteger(rounded) ? String(rounded) : String(rounded);
}

// ============================================================================
// 3. Dynamic Math Parameter Generation & Template Interpolation
// ============================================================================

export function generateDynamicParams(
  template: ParamTemplate | null | undefined,
  seedKey: string
): Record<string, number> {
  const vars: Record<string, number> = {};
  if (!template) return vars;

  const rand = createSeededRng(hashStringToSeed(seedKey));

  if (template.vars && typeof template.vars === "object") {
    for (const [name, spec] of Object.entries(template.vars)) {
      if (!spec || typeof spec !== "object") continue;
      const min = Number(spec.min);
      const max = Number(spec.max);
      const step = spec.step && spec.step > 0 ? Number(spec.step) : 1;
      const excludeSet = new Set(
        Array.isArray(spec.exclude) ? spec.exclude.map(Number) : []
      );

      if (!Number.isFinite(min) || !Number.isFinite(max) || max < min) {
        continue;
      }

      const candidates: number[] = [];
      const stepsCount = Math.min(500, Math.floor((max - min) / step) + 1);
      for (let i = 0; i < stepsCount; i += 1) {
        const val = Math.round((min + i * step) * 1e6) / 1e6;
        if (val <= max + 1e-9 && !excludeSet.has(val)) {
          candidates.push(val);
        }
      }

      if (candidates.length > 0) {
        const idx = Math.floor(rand() * candidates.length);
        vars[name] = candidates[idx];
      } else {
        vars[name] = min;
      }
    }
  }

  if (template.computed && typeof template.computed === "object") {
    for (const [name, formula] of Object.entries(template.computed)) {
      if (typeof formula !== "string") continue;
      const evaluated = evaluateMathExpr(formula, vars);
      if (evaluated !== null) {
        vars[name] = evaluated;
      }
    }
  }

  return vars;
}

/**
 * แทนที่นิพจน์ {{expr}} ในข้อความ/สมการด้วยค่าตัวเลขที่สุ่มได้จริงของนักเรียนคนนั้น
 * เช่น "จงแก้สมการ ${{a}}x + {{b}} = {{c}}$" -> "จงแก้สมการ $3x + 5 = 17$"
 */
export function interpolateMathTemplate(
  text: string,
  vars: Record<string, number>
): string {
  if (!text || !text.includes("{{")) return text;
  return text.replace(/\{\{([^{}]+)\}\}/g, (match, innerExpr: string) => {
    const val = evaluateMathExpr(innerExpr, vars);
    if (val === null) return match;
    return formatMathNumber(val);
  });
}

// ============================================================================
// 4. Question Rendering (Student View without Answer Keys)
// ============================================================================

export function renderQuestionForStudent(
  question: QuestionRecord,
  renderedParams: RenderedParamsRecord,
  savedResponse?: StudentResponseJson | null
): RenderedQuestionForStudent {
  const vars = renderedParams.vars ?? {};
  const promptLatex = interpolateMathTemplate(question.prompt_latex, vars);

  let choices = Array.isArray(question.choices_json)
    ? question.choices_json.map((c) => ({
        id: c.id,
        label_latex: interpolateMathTemplate(c.label_latex, vars),
      }))
    : [];

  if (renderedParams.choice_order && renderedParams.choice_order.length > 0) {
    const choiceMap = new Map(choices.map((c) => [c.id, c]));
    const ordered: ChoiceTemplateItem[] = [];
    for (const cid of renderedParams.choice_order) {
      const found = choiceMap.get(cid);
      if (found) ordered.push(found);
    }
    for (const c of choices) {
      if (!ordered.some((o) => o.id === c.id)) ordered.push(c);
    }
    choices = ordered;
  }

  const steps = Array.isArray(question.answer_key_json?.steps)
    ? question.answer_key_json.steps.map((s) => ({
        id: s.id,
        label_latex: interpolateMathTemplate(s.label_latex, vars),
      }))
    : [];

  return {
    question_id: question.id,
    q_type: question.q_type,
    points: Number(question.points) || 1,
    question_order: renderedParams.question_order,
    difficulty_level:
      question.difficulty_level === 1 || question.difficulty_level === 3
        ? question.difficulty_level
        : 2,
    prompt_latex: promptLatex,
    graph_image_url: question.graph_image_url,
    choices,
    steps,
    saved_response: savedResponse ?? {},
  };
}

// ============================================================================
// 5. Auto-Grading Engine (Server-side)
// ============================================================================

function normalizeTextAnswer(raw: string): string {
  return raw.trim().replace(/\s+/g, "").toLowerCase();
}

function compareStudentInputToTarget(
  studentInput: string,
  expectedExpression: string,
  vars: Record<string, number>,
  tolerance = 0.01,
  acceptedAnswers?: string[]
): { isCorrect: boolean; expectedDisplay: string } {
  const cleanedInput = studentInput.trim();
  const expectedNumber = evaluateMathExpr(expectedExpression, vars);
  const expectedDisplay =
    expectedNumber !== null
      ? formatMathNumber(expectedNumber)
      : interpolateMathTemplate(expectedExpression, vars);

  if (!cleanedInput) {
    return { isCorrect: false, expectedDisplay };
  }

  // 1) Numeric comparison (supports fractions like "3/4" or "-5/2")
  if (expectedNumber !== null) {
    const studentNumber = evaluateMathExpr(cleanedInput, {});
    if (
      studentNumber !== null &&
      Math.abs(studentNumber - expectedNumber) <= tolerance
    ) {
      return { isCorrect: true, expectedDisplay };
    }
  }

  // 2) Normalized string match against interpolated expected string
  const normInput = normalizeTextAnswer(cleanedInput);
  if (normInput === normalizeTextAnswer(expectedDisplay)) {
    return { isCorrect: true, expectedDisplay };
  }

  // 3) Optional extra accepted answers
  if (Array.isArray(acceptedAnswers)) {
    for (const candidate of acceptedAnswers) {
      const rendered = interpolateMathTemplate(candidate, vars);
      if (normInput === normalizeTextAnswer(rendered)) {
        return { isCorrect: true, expectedDisplay };
      }
    }
  }

  return { isCorrect: false, expectedDisplay };
}

export function gradeQuestionAnswer(
  question: QuestionRecord,
  renderedParams: RenderedParamsRecord,
  response: StudentResponseJson | null | undefined
): GradedAnswerReview {
  const vars = renderedParams.vars ?? {};
  const maxPoints = Number(question.points) || 1;
  const key = question.answer_key_json ?? {};
  const explanationLatex = key.explanation_latex
    ? interpolateMathTemplate(key.explanation_latex, vars)
    : null;

  if (question.q_type === "mc") {
    const correctId = key.correct_choice_id ?? "";
    const chosenId = response?.choice_id ?? "";
    const isCorrect = Boolean(correctId) && chosenId === correctId;
    const correctChoice = question.choices_json.find((c) => c.id === correctId);
    const correctDisplay = correctChoice
      ? interpolateMathTemplate(correctChoice.label_latex, vars)
      : "-";

    return {
      question_id: question.id,
      earned_score: isCorrect ? maxPoints : 0,
      max_points: maxPoints,
      is_correct: isCorrect,
      correct_display: correctDisplay,
      explanation_latex: explanationLatex,
    };
  }

  if (question.q_type === "fill") {
    const expression = key.expression ?? "";
    const tolerance =
      typeof key.tolerance === "number" && key.tolerance >= 0
        ? key.tolerance
        : 0.01;
    const result = compareStudentInputToTarget(
      response?.text ?? "",
      expression,
      vars,
      tolerance,
      key.accepted_answers
    );

    return {
      question_id: question.id,
      earned_score: result.isCorrect ? maxPoints : 0,
      max_points: maxPoints,
      is_correct: result.isCorrect,
      correct_display: result.expectedDisplay,
      explanation_latex: explanationLatex,
    };
  }

  if (question.q_type === "step") {
    const keySteps = Array.isArray(key.steps) ? key.steps : [];
    const studentSteps = response?.steps ?? {};

    if (keySteps.length === 0) {
      return {
        question_id: question.id,
        earned_score: 0,
        max_points: maxPoints,
        is_correct: false,
        correct_display: "-",
        explanation_latex: explanationLatex,
        step_results: [],
      };
    }

    let correctCount = 0;
    const stepResults = keySteps.map((step) => {
      const studentVal = studentSteps[step.id] ?? "";
      const cmp = compareStudentInputToTarget(
        studentVal,
        step.expression,
        vars,
        typeof step.tolerance === "number" ? step.tolerance : 0.01
      );
      if (cmp.isCorrect) correctCount += 1;
      return {
        id: step.id,
        label_latex: interpolateMathTemplate(step.label_latex, vars),
        student_value: studentVal,
        expected_value: cmp.expectedDisplay,
        is_correct: cmp.isCorrect,
      };
    });

    const earned =
      Math.round((correctCount / keySteps.length) * maxPoints * 100) / 100;

    return {
      question_id: question.id,
      earned_score: earned,
      max_points: maxPoints,
      is_correct: correctCount === keySteps.length,
      correct_display: stepResults
        .map((s, idx) => `ขั้นที่ ${idx + 1}: ${s.expected_value}`)
        .join(" | "),
      explanation_latex: explanationLatex,
      step_results: stepResults,
    };
  }

  // q_type = "photo" (graded via Gemini AI draft + Teacher confirmation)
  const rubricText = key.rubric
    ? interpolateMathTemplate(key.rubric, vars)
    : null;
  return {
    question_id: question.id,
    earned_score: 0,
    max_points: maxPoints,
    is_correct: false,
    correct_display: rubricText ?? "ตรวจแสดงวิธีทำจากรูปถ่ายสมุด",
    explanation_latex: explanationLatex,
  };
}

export function generateFourDigitRoomCode(): string {
  const num = Math.floor(1000 + Math.random() * 9000);
  return String(num);
}

export function generatePaperCode(gradeLevel?: number | null): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let suffix = "";
  for (let i = 0; i < 3; i += 1) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  const prefix = gradeLevel ? `M${gradeLevel}` : "MX";
  return `#${prefix}-${suffix}`;
}

export function computeBestScore(
  attempts: Array<{ status: string; total_score: number | string }>
): number {
  const completed = attempts.filter(
    (a) => a.status === "submitted" || a.status === "graded"
  );
  if (completed.length === 0) return 0;
  return Math.max(...completed.map((a) => Number(a.total_score) || 0));
}
