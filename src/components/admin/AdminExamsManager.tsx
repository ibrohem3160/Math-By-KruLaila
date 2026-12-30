"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Dices,
  FileJson,
  ImageIcon,
  Loader2,
  LogOut,
  Plus,
  Radio,
  Save,
  Sparkles,
  Trash2,
} from "lucide-react";
import { MathRenderer } from "@/components/MathRenderer";
import {
  generateDynamicParams,
  gradeQuestionAnswer,
  renderQuestionForStudent,
  type ChoiceTemplateItem,
  type ExamType,
  type ParamTemplate,
  type QuestionRecord,
  type QuestionType,
  type StepKeyItem,
} from "@/lib/exam-engine";
import type {
  LessonRecord,
  ObecIndicatorRecord,
  SubjectRecord,
} from "@/lib/curriculum";
import { AdminSubNav } from "./AdminSubNav";
import { JsonBulkImportModal } from "./JsonBulkImportModal";
import {
  DIFFICULTY_META,
  normalizeDifficultyLevel,
  parseLevelMix,
  type DifficultyLevel,
  type LevelMixJson,
} from "@/lib/difficulty";

interface ExamListItem {
  id: string;
  lesson_id: string;
  indicator_id: string | null;
  exam_type: ExamType;
  title: string | null;
  time_limit_min: number;
  max_attempts: number;
  questions_count: number;
  level_mix_json?: LevelMixJson | null;
  lessons:
    | {
        id: string;
        chapter_no: number;
        title: string;
        subject_id: string;
        subjects:
          | {
              id: string;
              grade_level: number;
              code: string;
              name: string;
            }
          | Array<{
              id: string;
              grade_level: number;
              code: string;
              name: string;
            }>
          | null;
      }
    | Array<{
        id: string;
        chapter_no: number;
        title: string;
        subject_id: string;
        subjects:
          | {
              id: string;
              grade_level: number;
              code: string;
              name: string;
            }
          | Array<{
              id: string;
              grade_level: number;
              code: string;
              name: string;
            }>
          | null;
      }>
    | null;
  obec_indicators:
    | { id: string; indicator_code: string }
    | Array<{ id: string; indicator_code: string }>
    | null;
}

interface QuestionFormState {
  id: string | null;
  q_type: QuestionType;
  prompt_latex: string;
  points: string;
  sort_order: string;
  difficulty_level: DifficultyLevel;
  graph_image_url: string;
  param_template_raw: string;
  // MC fields
  choices: ChoiceTemplateItem[];
  correct_choice_id: string;
  // Fill fields
  fill_expression: string;
  fill_tolerance: string;
  // Step fields
  steps: StepKeyItem[];
  // Photo rubric
  photo_rubric: string;
  // Explanation
  explanation_latex: string;
}

const DYNAMIC_PRESETS: Array<{
  label: string;
  q_type: QuestionType;
  prompt_latex: string;
  param_template: ParamTemplate;
  choices?: ChoiceTemplateItem[];
  correct_choice_id?: string;
  fill_expression?: string;
  steps?: StepKeyItem[];
  photo_rubric?: string;
  explanation_latex: string;
}> = [
  {
    label: "สมการ ax + b = c (เติมคำตอบ)",
    q_type: "fill",
    prompt_latex: "จงแก้สมการ ${{a}}x + {{b}} = {{c}}$ เพื่อหาค่า $x$",
    param_template: {
      vars: {
        a: { min: 2, max: 9 },
        x: { min: -5, max: 9, exclude: [0] },
        b: { min: 1, max: 15 },
      },
      computed: { c: "a * x + b" },
    },
    fill_expression: "x",
    explanation_latex:
      "ย้าย ${{b}}$ ไปลบจะได้ ${{a}}x = {{c - b}}$ แล้วหารด้วย ${{a}}$ จะได้ $x = {{x}}$",
  },
  {
    label: "สมการ ax + b = c (Step-by-step)",
    q_type: "step",
    prompt_latex: "จงแสดงขั้นตอนการแก้สมการ ${{a}}x + {{b}} = {{c}}$ ทีละขั้น",
    param_template: {
      vars: {
        a: { min: 2, max: 8 },
        x: { min: 2, max: 10 },
        b: { min: 1, max: 12 },
      },
      computed: { c: "a * x + b" },
    },
    steps: [
      {
        id: "s1",
        label_latex: "ขั้นที่ 1: นำ ${{b}}$ ลบทั้งสองข้าง จะได้ ${{a}}x =$",
        expression: "c - b",
        tolerance: 0.01,
      },
      {
        id: "s2",
        label_latex: "ขั้นที่ 2: นำ ${{a}}$ หารทั้งสองข้าง จะได้ $x =$",
        expression: "x",
        tolerance: 0.01,
      },
    ],
    explanation_latex:
      "ขั้นที่ 1: ${{a}}x = {{c}} - {{b}} = {{c - b}}$, ขั้นที่ 2: $x = \\frac{{{c - b}}}{{{a}}} = {{x}}$",
  },
  {
    label: "แยกตัวประกอบพหุนาม (ปรนัย)",
    q_type: "mc",
    prompt_latex:
      "จงแยกตัวประกอบของพหุนาม $x^2 + {{b}}x + {{c}}$",
    param_template: {
      vars: {
        p: { min: 1, max: 6 },
        q: { min: 2, max: 7 },
      },
      computed: { b: "p + q", c: "p * q" },
    },
    choices: [
      { id: "c1", label_latex: "$(x + {{p}})(x + {{q}})$" },
      { id: "c2", label_latex: "$(x - {{p}})(x - {{q}})$" },
      { id: "c3", label_latex: "$(x + {{p}})(x - {{q}})$" },
      { id: "c4", label_latex: "$(x + {{p + 1}})(x + {{q}})$" },
    ],
    correct_choice_id: "c1",
    explanation_latex:
      "หาจำนวนสองจำนวนที่บวกกันได้ ${{b}}$ และคูณกันได้ ${{c}}$ คือ ${{p}}$ และ ${{q}}$",
  },
  {
    label: "แสดงวิธีทำสมการกำลังสอง (ถ่ายรูป)",
    q_type: "photo",
    prompt_latex:
      "จงแสดงวิธีทำในการแยกตัวประกอบและหาคำตอบของสมการ $x^2 - {{b}}x + {{c}} = 0$",
    param_template: {
      vars: {
        p: { min: 1, max: 5 },
        q: { min: 2, max: 7 },
      },
      computed: { b: "p + q", c: "p * q" },
    },
    photo_rubric:
      "เกณฑ์ 5 คะแนน: แยกตัวประกอบได้ถูกต้องเป็น $(x-{{p}})(x-{{q}})=0$ (2 คะแนน), ตั้งสมการแต่ละวงเล็บเท่ากับ 0 (1 คะแนน), สรุปคำตอบ $x={{p}}$ หรือ $x={{q}}$ ครบทั้งสองค่า (2 คะแนน)",
    explanation_latex:
      "คำตอบที่ถูกต้องคือ $x = {{p}}$ หรือ $x = {{q}}$",
  },
];

function createEmptyQuestionForm(nextOrder = 1): QuestionFormState {
  return {
    id: null,
    q_type: "mc",
    prompt_latex: "",
    points: "1",
    sort_order: String(nextOrder),
    difficulty_level: 2,
    graph_image_url: "",
    param_template_raw: JSON.stringify({ vars: {}, computed: {} }, null, 2),
    choices: [
      { id: "c1", label_latex: "" },
      { id: "c2", label_latex: "" },
      { id: "c3", label_latex: "" },
      { id: "c4", label_latex: "" },
    ],
    correct_choice_id: "c1",
    fill_expression: "",
    fill_tolerance: "0.01",
    steps: [
      { id: "s1", label_latex: "ขั้นที่ 1:", expression: "", tolerance: 0.01 },
      { id: "s2", label_latex: "ขั้นที่ 2:", expression: "", tolerance: 0.01 },
    ],
    photo_rubric: "",
    explanation_latex: "",
  };
}

function questionToFormState(q: QuestionRecord): QuestionFormState {
  const defaultChoices: ChoiceTemplateItem[] = [
    { id: "c1", label_latex: "" },
    { id: "c2", label_latex: "" },
    { id: "c3", label_latex: "" },
    { id: "c4", label_latex: "" },
  ];

  return {
    id: q.id,
    q_type: q.q_type,
    prompt_latex: q.prompt_latex,
    points: String(q.points ?? 1),
    sort_order: String(q.sort_order ?? 1),
    difficulty_level: normalizeDifficultyLevel(q.difficulty_level),
    graph_image_url: q.graph_image_url ?? "",
    param_template_raw: JSON.stringify(
      q.param_template_json ?? { vars: {}, computed: {} },
      null,
      2
    ),
    choices:
      Array.isArray(q.choices_json) && q.choices_json.length > 0
        ? q.choices_json
        : defaultChoices,
    correct_choice_id: q.answer_key_json?.correct_choice_id ?? "c1",
    fill_expression: q.answer_key_json?.expression ?? "",
    fill_tolerance: String(q.answer_key_json?.tolerance ?? 0.01),
    steps:
      Array.isArray(q.answer_key_json?.steps) &&
      q.answer_key_json.steps.length > 0
        ? q.answer_key_json.steps
        : [
            { id: "s1", label_latex: "ขั้นที่ 1:", expression: "", tolerance: 0.01 },
            { id: "s2", label_latex: "ขั้นที่ 2:", expression: "", tolerance: 0.01 },
          ],
    photo_rubric: q.answer_key_json?.rubric ?? "",
    explanation_latex: q.answer_key_json?.explanation_latex ?? "",
  };
}

export function AdminExamsManager({
  adminEmail,
  adminName,
}: {
  adminEmail: string;
  adminName: string | null;
}) {
  const router = useRouter();

  const [subjects, setSubjects] = useState<SubjectRecord[]>([]);
  const [selectedSubjectId, setSelectedSubjectId] = useState("");
  const [lessons, setLessons] = useState<LessonRecord[]>([]);
  const [indicators, setIndicators] = useState<ObecIndicatorRecord[]>([]);

  const [exams, setExams] = useState<ExamListItem[]>([]);
  const [examsLoaded, setExamsLoaded] = useState(false);
  const [selectedExamId, setSelectedExamId] = useState("");

  const [questions, setQuestions] = useState<QuestionRecord[]>([]);
  const [loadedExamId, setLoadedExamId] = useState<string | null>(null);

  // Create exam form
  const [newLessonId, setNewLessonId] = useState("");
  const [newIndicatorId, setNewIndicatorId] = useState("");
  const [newExamType, setNewExamType] = useState<ExamType>("post");
  const [newExamTitle, setNewExamTitle] = useState("");
  const [newTimeLimit, setNewTimeLimit] = useState("20");
  const [newMaxAttempts, setNewMaxAttempts] = useState("2");
  const [mixL1, setMixL1] = useState("0");
  const [mixL2, setMixL2] = useState("0");
  const [mixL3, setMixL3] = useState("0");
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [editMixL1, setEditMixL1] = useState("0");
  const [editMixL2, setEditMixL2] = useState("0");
  const [editMixL3, setEditMixL3] = useState("0");

  // Question form + Live dynamic preview seed
  const [qForm, setQForm] = useState<QuestionFormState>(() =>
    createEmptyQuestionForm(1)
  );
  const [previewSeed, setPreviewSeed] = useState("preview-seed-1");

  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [notice, setNotice] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const showNotice = useCallback((type: "success" | "error", text: string) => {
    setNotice({ type, text });
  }, []);

  // Load subjects & exams initially
  useEffect(() => {
    let active = true;

    Promise.all([
      fetch("/api/admin/subjects", { cache: "no-store" }).then((r) => r.json()),
      fetch("/api/admin/exams", { cache: "no-store" }).then((r) => r.json()),
    ])
      .then(([subPayload, examPayload]) => {
        if (!active) return;
        const subList = (subPayload as { subjects?: SubjectRecord[] }).subjects ?? [];
        const examList = (examPayload as { exams?: ExamListItem[] }).exams ?? [];
        setSubjects(subList);
        if (subList.length > 0) setSelectedSubjectId(subList[0].id);
        setExams(examList);
        if (examList.length > 0) setSelectedExamId(examList[0].id);
      })
      .catch(() => {
        if (active) showNotice("error", "โหลดข้อมูลรายวิชาและชุดข้อสอบไม่สำเร็จ");
      })
      .finally(() => {
        if (active) setExamsLoaded(true);
      });

    return () => {
      active = false;
    };
  }, [showNotice]);

  // Load lessons & indicators when selectedSubjectId changes
  useEffect(() => {
    if (!selectedSubjectId) return;
    let active = true;

    Promise.all([
      fetch(
        `/api/admin/lessons?subject_id=${encodeURIComponent(selectedSubjectId)}`,
        { cache: "no-store" }
      ).then((r) => r.json()),
      fetch(
        `/api/admin/indicators?subject_id=${encodeURIComponent(selectedSubjectId)}`,
        { cache: "no-store" }
      ).then((r) => r.json()),
    ])
      .then(([lesPayload, indPayload]) => {
        if (!active) return;
        const lesList = (lesPayload as { lessons?: LessonRecord[] }).lessons ?? [];
        const indList =
          (indPayload as { indicators?: ObecIndicatorRecord[] }).indicators ?? [];
        setLessons(lesList);
        setIndicators(indList);
        setNewLessonId(lesList[0]?.id ?? "");
        setNewIndicatorId(lesList[0]?.indicator_id ?? "");
      })
      .catch(() => {
        if (active) showNotice("error", "โหลดบทเรียนของรายวิชานี้ไม่สำเร็จ");
      });

    return () => {
      active = false;
    };
  }, [selectedSubjectId, showNotice]);

  // Load questions when selectedExamId changes
  useEffect(() => {
    if (!selectedExamId) return;
    let active = true;

    fetch(`/api/admin/questions?exam_id=${encodeURIComponent(selectedExamId)}`, {
      cache: "no-store",
    })
      .then((r) => r.json())
      .then((payload) => {
        if (!active) return;
        setQuestions((payload as { questions?: QuestionRecord[] }).questions ?? []);
      })
      .catch(() => {
        if (active) showNotice("error", "โหลดรายการข้อสอบไม่สำเร็จ");
      })
      .finally(() => {
        if (active) setLoadedExamId(selectedExamId);
      });

    return () => {
      active = false;
    };
  }, [selectedExamId, showNotice]);

  const reloadExams = useCallback(async (preferredId?: string) => {
    const res = await fetch("/api/admin/exams", { cache: "no-store" });
    const data = (await res.json()) as { exams?: ExamListItem[] };
    const list = data.exams ?? [];
    setExams(list);
    setSelectedExamId((prev) => {
      if (preferredId && list.some((e) => e.id === preferredId)) return preferredId;
      if (prev && list.some((e) => e.id === prev)) return prev;
      return list[0]?.id ?? "";
    });
  }, []);

  const reloadQuestions = useCallback(async (examId: string) => {
    if (!examId) return;
    const res = await fetch(
      `/api/admin/questions?exam_id=${encodeURIComponent(examId)}`,
      { cache: "no-store" }
    );
    const data = (await res.json()) as { questions?: QuestionRecord[] };
    setQuestions(data.questions ?? []);
    setLoadedExamId(examId);
  }, []);

  const activeQuestions = useMemo(
    () => (selectedExamId ? questions : []),
    [selectedExamId, questions]
  );

  const selectedExam = useMemo(
    () => exams.find((e) => e.id === selectedExamId) ?? null,
    [exams, selectedExamId]
  );

  // Build live preview of dynamic question
  const livePreview = useMemo(() => {
    let parsedParams: ParamTemplate = {};
    let parseError: string | null = null;
    try {
      const obj = JSON.parse(qForm.param_template_raw || "{}");
      if (obj && typeof obj === "object") {
        parsedParams = obj as ParamTemplate;
      }
    } catch {
      parseError = "รูปแบบ JSON ของ Dynamic Parameters ไม่ถูกต้อง";
    }

    const vars = generateDynamicParams(parsedParams, previewSeed);
    const fakeQuestion: QuestionRecord = {
      id: "preview",
      exam_id: selectedExamId || "preview",
      q_type: qForm.q_type,
      prompt_latex: qForm.prompt_latex || "(พิมพ์โจทย์เพื่อดูตัวอย่าง)",
      param_template_json: parsedParams,
      choices_json: qForm.choices,
      answer_key_json:
        qForm.q_type === "mc"
          ? {
              correct_choice_id: qForm.correct_choice_id,
              explanation_latex: qForm.explanation_latex,
            }
          : qForm.q_type === "fill"
            ? {
                expression: qForm.fill_expression,
                tolerance: Number(qForm.fill_tolerance) || 0.01,
                explanation_latex: qForm.explanation_latex,
              }
            : qForm.q_type === "step"
              ? {
                  steps: qForm.steps,
                  explanation_latex: qForm.explanation_latex,
                }
              : {
                  rubric: qForm.photo_rubric,
                  explanation_latex: qForm.explanation_latex,
                },
      graph_image_url: qForm.graph_image_url.trim() || null,
      points: Number(qForm.points) || 1,
      sort_order: 1,
    };

    const rendered = renderQuestionForStudent(fakeQuestion, {
      vars,
      question_order: 1,
    });
    const graded = gradeQuestionAnswer(
      fakeQuestion,
      { vars, question_order: 1 },
      null
    );

    return { parseError, vars, rendered, graded };
  }, [qForm, previewSeed, selectedExamId]);

  async function handleCreateExam(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!newLessonId) {
      showNotice("error", "กรุณาเลือกบทเรียนก่อนสร้างชุดข้อสอบ");
      return;
    }

    setBusyAction("create-exam");
    setNotice(null);
    try {
      const res = await fetch("/api/admin/exams", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lesson_id: newLessonId,
          indicator_id: newIndicatorId || null,
          exam_type: newExamType,
          title: newExamTitle.trim() || undefined,
          time_limit_min: Number(newTimeLimit) || 20,
          max_attempts: Number(newMaxAttempts) || (newExamType === "post" ? 2 : 1),
          level_mix_json: parseLevelMix({
            level_1: Number(mixL1) || 0,
            level_2: Number(mixL2) || 0,
            level_3: Number(mixL3) || 0,
          }),
        }),
      });
      const data = (await res.json()) as { exam?: { id: string; title: string }; error?: string };
      if (!res.ok || !data.exam) {
        showNotice("error", data.error ?? "สร้างชุดข้อสอบไม่สำเร็จ");
        return;
      }
      setNewExamTitle("");
      setMixL1("0");
      setMixL2("0");
      setMixL3("0");
      showNotice("success", `สร้างชุดข้อสอบ "${data.exam.title}" เรียบร้อยแล้ว`);
      await reloadExams(data.exam.id);
      setQForm(createEmptyQuestionForm(1));
    } finally {
      setBusyAction(null);
    }
  }

  async function handleDeleteExam(examId: string) {
    if (!window.confirm("ต้องการลบชุดข้อสอบนี้และคำถามทั้งหมดในชุดหรือไม่?")) return;
    setBusyAction(`del-exam-${examId}`);
    try {
      const res = await fetch(`/api/admin/exams?id=${encodeURIComponent(examId)}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        showNotice("error", data.error ?? "ลบชุดข้อสอบไม่สำเร็จ");
        return;
      }
      showNotice("success", "ลบชุดข้อสอบเรียบร้อยแล้ว");
      await reloadExams();
    } finally {
      setBusyAction(null);
    }
  }

  function applyPreset(preset: (typeof DYNAMIC_PRESETS)[number]) {
    setQForm((prev) => ({
      ...prev,
      q_type: preset.q_type,
      prompt_latex: preset.prompt_latex,
      param_template_raw: JSON.stringify(preset.param_template, null, 2),
      choices: preset.choices ?? prev.choices,
      correct_choice_id: preset.correct_choice_id ?? prev.correct_choice_id,
      fill_expression: preset.fill_expression ?? prev.fill_expression,
      steps: preset.steps ?? prev.steps,
      photo_rubric: preset.photo_rubric ?? prev.photo_rubric,
      explanation_latex: preset.explanation_latex,
    }));
    setPreviewSeed(`seed-${Date.now()}`);
  }

  async function handleSaveQuestion(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedExamId) {
      showNotice("error", "กรุณาเลือกชุดข้อสอบก่อนบันทึกข้อคำถาม");
      return;
    }

    let paramTemplateObj: ParamTemplate = {};
    try {
      paramTemplateObj = JSON.parse(qForm.param_template_raw || "{}");
    } catch {
      showNotice("error", "JSON ของ Dynamic Math Parameters ไม่ถูกต้อง");
      return;
    }

    const answerKey =
      qForm.q_type === "mc"
        ? {
            correct_choice_id: qForm.correct_choice_id,
            explanation_latex: qForm.explanation_latex.trim() || undefined,
          }
        : qForm.q_type === "fill"
          ? {
              expression: qForm.fill_expression.trim(),
              tolerance: Number(qForm.fill_tolerance) || 0.01,
              explanation_latex: qForm.explanation_latex.trim() || undefined,
            }
          : qForm.q_type === "step"
            ? {
                steps: qForm.steps
                  .filter((s) => s.label_latex.trim() && s.expression.trim())
                  .map((s) => ({
                    ...s,
                    label_latex: s.label_latex.trim(),
                    expression: s.expression.trim(),
                  })),
                explanation_latex: qForm.explanation_latex.trim() || undefined,
              }
            : {
                rubric: qForm.photo_rubric.trim() || undefined,
                explanation_latex: qForm.explanation_latex.trim() || undefined,
              };

    setBusyAction("save-question");
    setNotice(null);

    try {
      const isEdit = Boolean(qForm.id);
      const res = await fetch("/api/admin/questions", {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: qForm.id ?? undefined,
          exam_id: selectedExamId,
          q_type: qForm.q_type,
          prompt_latex: qForm.prompt_latex.trim(),
          param_template_json: paramTemplateObj,
          choices_json: qForm.q_type === "mc" ? qForm.choices : [],
          answer_key_json: answerKey,
          graph_image_url: qForm.graph_image_url.trim() || null,
          points: Number(qForm.points) || 1,
          sort_order: Number(qForm.sort_order) || activeQuestions.length + 1,
          difficulty_level: qForm.difficulty_level,
        }),
      });

      const data = (await res.json()) as {
        question?: QuestionRecord;
        error?: string;
      };
      if (!res.ok || !data.question) {
        showNotice("error", data.error ?? "บันทึกข้อคำถามไม่สำเร็จ");
        return;
      }

      showNotice(
        "success",
        `${isEdit ? "อัปเดต" : "เพิ่ม"}ข้อคำถามเรียบร้อยแล้ว`
      );
      await Promise.all([
        reloadQuestions(selectedExamId),
        reloadExams(selectedExamId),
      ]);
      if (!isEdit) {
        setQForm(createEmptyQuestionForm(activeQuestions.length + 2));
      }
    } finally {
      setBusyAction(null);
    }
  }

  async function handleDeleteQuestion(q: QuestionRecord) {
    if (!window.confirm("ต้องการลบข้อคำถามนี้หรือไม่?")) return;
    setBusyAction(`del-q-${q.id}`);
    try {
      const res = await fetch(
        `/api/admin/questions?id=${encodeURIComponent(q.id)}&exam_id=${encodeURIComponent(selectedExamId)}`,
        { method: "DELETE" }
      );
      if (!res.ok) {
        showNotice("error", "ลบข้อคำถามไม่สำเร็จ");
        return;
      }
      if (qForm.id === q.id) {
        setQForm(createEmptyQuestionForm(activeQuestions.length));
      }
      await Promise.all([
        reloadQuestions(selectedExamId),
        reloadExams(selectedExamId),
      ]);
    } finally {
      setBusyAction(null);
    }
  }

  async function handleAdminLogout() {
    setBusyAction("logout");
    try {
      await fetch("/api/auth/admin/logout", { method: "POST" });
    } finally {
      router.replace("/admin/login");
      router.refresh();
    }
  }

  const loadingQuestions =
    Boolean(selectedExamId) && loadedExamId !== selectedExamId;

  const qTypeLabels: Record<QuestionType, string> = {
    mc: "ปรนัย 4 ตัวเลือก",
    fill: "เติมคำตอบ",
    step: "Step-by-step อัตโนมัติ",
    photo: "อัปโหลดรูปวิธีทำ",
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6 sm:py-10">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-surface p-5 shadow-xs sm:p-6">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-3 py-1 text-xs font-semibold text-accent">
            Teacher Admin Panel • Sprint 3
          </span>
          <h1 className="mt-2 font-heading text-2xl font-bold text-foreground sm:text-3xl">
            คลังข้อสอบ Pre-test / Post-test &amp; Dynamic Math
          </h1>
          <p className="mt-1 text-sm text-muted">
            เข้าสู่ระบบโดย {adminName ? `${adminName} (${adminEmail})` : adminEmail}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setImportModalOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-white hover:bg-accent-hover cursor-pointer"
          >
            <FileJson className="h-4 w-4" aria-hidden="true" />
            Import ข้อสอบ (JSON)
          </button>
          <Link
            href="/admin/exam-control"
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
          >
            <Radio className="h-4 w-4" aria-hidden="true" />
            ไปห้องควบคุมการสอบ Realtime
          </Link>
          <button
            type="button"
            onClick={handleAdminLogout}
            disabled={busyAction === "logout"}
            className="inline-flex items-center gap-2 rounded-xl border border-border bg-background px-4 py-2.5 text-sm font-semibold text-foreground hover:bg-surface-muted cursor-pointer"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            ออก
          </button>
        </div>
      </div>

      <JsonBulkImportModal
        open={importModalOpen}
        onClose={() => setImportModalOpen(false)}
        contextLabel={
          selectedExam
            ? `รองรับทั้งวาง questions[] เข้าชุด "${selectedExam.title || "ที่เลือก"}" หรือวางบทเรียน+ชุดข้อสอบครบชุด`
            : "สร้างบทเรียนและชุดข้อสอบพร้อมระดับความยาก 1–3 จาก JSON"
        }
        targetExamId={selectedExamId || null}
        targetSubjectId={selectedSubjectId || null}
        onImported={async (summaryText) => {
          showNotice("success", summaryText);
          await reloadExams(selectedExamId || undefined);
          if (selectedExamId) {
            await reloadQuestions(selectedExamId);
          }
        }}
      />

      <AdminSubNav />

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

      {/* Section 1: Create & Select Exam */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="rounded-2xl border border-border bg-surface p-5 shadow-xs lg:col-span-5">
          <h2 className="flex items-center gap-2 font-heading text-lg font-semibold text-foreground">
            <Plus className="h-5 w-5 text-accent" />
            1. สร้างชุดข้อสอบใหม่
          </h2>

          <form onSubmit={handleCreateExam} className="mt-4 space-y-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-muted">
                รายวิชา
              </label>
              <select
                value={selectedSubjectId}
                onChange={(e) => setSelectedSubjectId(e.target.value)}
                className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground"
              >
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    ม.{s.grade_level} • {s.code} {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid gap-2.5 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-muted">
                  บทเรียน
                </label>
                <select
                  required
                  value={newLessonId}
                  onChange={(e) => {
                    const lid = e.target.value;
                    setNewLessonId(lid);
                    const found = lessons.find((l) => l.id === lid);
                    if (found?.indicator_id) setNewIndicatorId(found.indicator_id);
                  }}
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground"
                >
                  <option value="">-- เลือกบทเรียน --</option>
                  {lessons.map((l) => (
                    <option key={l.id} value={l.id}>
                      บทที่ {l.chapter_no}: {l.title}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-muted">
                  ผูกตัวชี้วัด สพฐ.
                </label>
                <select
                  value={newIndicatorId}
                  onChange={(e) => setNewIndicatorId(e.target.value)}
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground"
                >
                  <option value="">-- เลือกตัวชี้วัด --</option>
                  {indicators.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.indicator_code}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid gap-2.5 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-muted">
                  ประเภทสอบ
                </label>
                <select
                  value={newExamType}
                  onChange={(e) => {
                    const t = e.target.value as ExamType;
                    setNewExamType(t);
                    setNewMaxAttempts(t === "post" ? "2" : "1");
                  }}
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground"
                >
                  <option value="pre">Pre-test</option>
                  <option value="post">Post-test</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-muted">
                  เวลา (นาที)
                </label>
                <input
                  type="number"
                  min={1}
                  max={180}
                  value={newTimeLimit}
                  onChange={(e) => setNewTimeLimit(e.target.value)}
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-muted">
                  จำนวนรอบสอบ
                </label>
                <select
                  value={newMaxAttempts}
                  onChange={(e) => setNewMaxAttempts(e.target.value)}
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground"
                >
                  <option value="1">1 รอบ</option>
                  <option value="2">2 รอบ (ซ่อมได้ 1 ครั้ง)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-muted">
                ชื่อชุดข้อสอบ
              </label>
              <input
                type="text"
                value={newExamTitle}
                onChange={(e) => setNewExamTitle(e.target.value)}
                placeholder="เช่น Post-test บทที่ 5 การแยกตัวประกอบ"
                className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground"
              />
            </div>

            <div className="rounded-xl border border-border bg-background p-3">
              <p className="text-[11px] font-semibold text-foreground">
                สัดส่วนสุ่มข้อสอบตามระดับความยาก (ใส่ 0 ทุกช่อง = ใช้ทุกข้อ)
              </p>
              <div className="mt-2 grid grid-cols-3 gap-2">
                <div>
                  <label className="mb-0.5 block text-[10px] text-muted">
                    L1 ปูพื้นฐาน
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={50}
                    value={mixL1}
                    onChange={(e) => setMixL1(e.target.value)}
                    className="w-full rounded-lg border border-border bg-surface px-2 py-1.5 text-xs text-foreground"
                  />
                </div>
                <div>
                  <label className="mb-0.5 block text-[10px] text-muted">
                    L2 มาตรฐาน
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={50}
                    value={mixL2}
                    onChange={(e) => setMixL2(e.target.value)}
                    className="w-full rounded-lg border border-border bg-surface px-2 py-1.5 text-xs text-foreground"
                  />
                </div>
                <div>
                  <label className="mb-0.5 block text-[10px] text-muted">
                    L3 ท้าทาย
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={50}
                    value={mixL3}
                    onChange={(e) => setMixL3(e.target.value)}
                    className="w-full rounded-lg border border-border bg-surface px-2 py-1.5 text-xs text-foreground"
                  />
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={!newLessonId || busyAction === "create-exam"}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-white hover:bg-accent-hover disabled:opacity-50 cursor-pointer"
            >
              {busyAction === "create-exam" ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Plus className="h-4 w-4" />
              )}
              สร้างชุดข้อสอบ
            </button>
          </form>
        </section>

        {/* Exam List */}
        <section className="rounded-2xl border border-border bg-surface p-5 shadow-xs lg:col-span-7">
          <h2 className="flex items-center gap-2 font-heading text-lg font-semibold text-foreground">
            <ClipboardList className="h-5 w-5 text-accent" />
            2. ชุดข้อสอบทั้งหมด ({exams.length})
          </h2>

          <div className="mt-4 max-h-80 space-y-2 overflow-y-auto pr-1">
            {!examsLoaded ? (
              <p className="text-sm text-muted">กำลังโหลดชุดข้อสอบ...</p>
            ) : exams.length === 0 ? (
              <p className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted">
                ยังไม่มีชุดข้อสอบ สร้างชุดแรกจากฟอร์มด้านซ้ายได้เลย
              </p>
            ) : (
              exams.map((exam) => {
                const isSelected = exam.id === selectedExamId;
                const lesson = Array.isArray(exam.lessons)
                  ? exam.lessons[0]
                  : exam.lessons;
                const subject = lesson
                  ? Array.isArray(lesson.subjects)
                    ? lesson.subjects[0]
                    : lesson.subjects
                  : null;
                const indicator = Array.isArray(exam.obec_indicators)
                  ? exam.obec_indicators[0]
                  : exam.obec_indicators;

                return (
                  <div
                    key={exam.id}
                    className={`flex items-start justify-between gap-2 rounded-xl border p-3.5 transition-colors ${
                      isSelected
                        ? "border-accent bg-accent-soft/60"
                        : "border-border bg-background hover:bg-surface-muted"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedExamId(exam.id);
                        setQForm(createEmptyQuestionForm(1));
                        const mx = parseLevelMix(exam.level_mix_json);
                        setEditMixL1(String(mx?.level_1 ?? 0));
                        setEditMixL2(String(mx?.level_2 ?? 0));
                        setEditMixL3(String(mx?.level_3 ?? 0));
                      }}
                      className="flex-1 text-left cursor-pointer"
                    >
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                        <span
                          className={`rounded-md px-2 py-0.5 font-bold uppercase ${
                            exam.exam_type === "post"
                              ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                              : "bg-sky-500/15 text-sky-700 dark:text-sky-300"
                          }`}
                        >
                          {exam.exam_type === "post" ? "Post-test" : "Pre-test"}
                        </span>
                        {subject ? (
                          <span className="rounded bg-surface-muted px-1.5 py-0.5 font-semibold text-foreground">
                            ม.{subject.grade_level} {subject.code}
                          </span>
                        ) : null}
                        {indicator ? (
                          <span className="rounded bg-accent-soft px-1.5 py-0.5 font-medium text-accent">
                            {indicator.indicator_code}
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-1.5 text-sm font-semibold text-foreground">
                        {exam.title || lesson?.title || "ชุดข้อสอบ"}
                      </p>
                      <p className="mt-0.5 text-xs text-muted">
                        {exam.questions_count} ข้อ • {exam.time_limit_min} นาที •
                        ทำได้สูงสุด {exam.max_attempts} รอบ
                        {(() => {
                          const mx = parseLevelMix(exam.level_mix_json);
                          return mx
                            ? ` • สุ่ม L1:${mx.level_1} / L2:${mx.level_2} / L3:${mx.level_3}`
                            : "";
                        })()}
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDeleteExam(exam.id)}
                      disabled={busyAction === `del-exam-${exam.id}`}
                      title="ลบชุดข้อสอบ"
                      className="rounded-lg p-1.5 text-muted hover:bg-red-500/10 hover:text-red-500 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>

      {/* Section 3: Questions List + Dynamic Math Builder */}
      {selectedExam ? (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Questions List */}
          <section className="rounded-2xl border border-border bg-surface p-5 shadow-xs lg:col-span-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-heading text-base font-bold text-foreground">
                3. รายการคำถาม ({activeQuestions.length} ข้อ)
              </h2>
              <button
                type="button"
                onClick={() =>
                  setQForm(createEmptyQuestionForm(activeQuestions.length + 1))
                }
                className="inline-flex items-center gap-1 rounded-lg bg-accent-soft px-2.5 py-1.5 text-xs font-semibold text-accent hover:bg-accent/20 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                ข้อใหม่
              </button>
            </div>

            <div className="mt-3 rounded-xl border border-border bg-background p-3 space-y-2">
              <div className="text-[11px] font-semibold text-foreground">
                สัดส่วนสุ่มของชุดนี้ (รวมข้อที่มี: L1={activeQuestions.filter((q) => normalizeDifficultyLevel(q.difficulty_level) === 1).length}, L2={activeQuestions.filter((q) => normalizeDifficultyLevel(q.difficulty_level) === 2).length}, L3={activeQuestions.filter((q) => normalizeDifficultyLevel(q.difficulty_level) === 3).length})
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                <input
                  type="number"
                  min={0}
                  max={50}
                  aria-label="สุ่ม Level 1"
                  placeholder="L1"
                  value={editMixL1}
                  onChange={(e) => setEditMixL1(e.target.value)}
                  className="w-full rounded-lg border border-border bg-surface px-2 py-1 text-xs text-foreground"
                />
                <input
                  type="number"
                  min={0}
                  max={50}
                  aria-label="สุ่ม Level 2"
                  placeholder="L2"
                  value={editMixL2}
                  onChange={(e) => setEditMixL2(e.target.value)}
                  className="w-full rounded-lg border border-border bg-surface px-2 py-1 text-xs text-foreground"
                />
                <input
                  type="number"
                  min={0}
                  max={50}
                  aria-label="สุ่ม Level 3"
                  placeholder="L3"
                  value={editMixL3}
                  onChange={(e) => setEditMixL3(e.target.value)}
                  className="w-full rounded-lg border border-border bg-surface px-2 py-1 text-xs text-foreground"
                />
              </div>
              <button
                type="button"
                disabled={busyAction === "save-mix"}
                onClick={async () => {
                  setBusyAction("save-mix");
                  try {
                    const mixObj = parseLevelMix({
                      level_1: Number(editMixL1) || 0,
                      level_2: Number(editMixL2) || 0,
                      level_3: Number(editMixL3) || 0,
                    });
                    const res = await fetch("/api/admin/exams", {
                      method: "PATCH",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        id: selectedExam.id,
                        exam_type: selectedExam.exam_type,
                        time_limit_min: selectedExam.time_limit_min,
                        max_attempts: selectedExam.max_attempts,
                        level_mix_json: mixObj,
                      }),
                    });
                    if (!res.ok) {
                      showNotice("error", "บันทึกสัดส่วนสุ่มไม่สำเร็จ");
                      return;
                    }
                    showNotice(
                      "success",
                      mixObj
                        ? `บันทึกสัดส่วนสุ่ม L1:${mixObj.level_1} / L2:${mixObj.level_2} / L3:${mixObj.level_3} แล้ว`
                        : "ตั้งค่าให้ใช้ข้อสอบทุกข้อแล้ว"
                    );
                    await reloadExams(selectedExam.id);
                  } finally {
                    setBusyAction(null);
                  }
                }}
                className="w-full rounded-lg bg-accent-soft px-2.5 py-1.5 text-[11px] font-semibold text-accent hover:bg-accent/20 cursor-pointer"
              >
                บันทึกสัดส่วนสุ่มข้อสอบ
              </button>
            </div>

            <div className="mt-3 space-y-2">
              {loadingQuestions ? (
                <p className="text-sm text-muted">กำลังโหลดคำถาม...</p>
              ) : activeQuestions.length === 0 ? (
                <p className="rounded-xl border border-dashed border-border p-4 text-center text-xs text-muted">
                  ยังไม่มีคำถามในชุดนี้ เพิ่มข้อแรกทางด้านขวาได้เลย
                </p>
              ) : (
                activeQuestions.map((q, idx) => {
                  const lvl = normalizeDifficultyLevel(q.difficulty_level);
                  const meta = DIFFICULTY_META[lvl];
                  return (
                    <div
                      key={q.id}
                      className={`rounded-xl border p-3 transition-colors ${
                        qForm.id === q.id
                          ? "border-accent bg-accent-soft/60"
                          : "border-border bg-background hover:bg-surface-muted"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => setQForm(questionToFormState(q))}
                          className="flex-1 text-left cursor-pointer"
                        >
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                            <span className="rounded bg-surface-muted px-1.5 py-0.5 font-bold text-foreground">
                              ข้อ {idx + 1}
                            </span>
                            <span
                              className={`rounded-full border px-1.5 py-0.5 font-semibold ${meta.badgeClass}`}
                            >
                              L{lvl}
                            </span>
                            <span className="rounded bg-accent-soft px-1.5 py-0.5 font-medium text-accent">
                              {qTypeLabels[q.q_type]}
                            </span>
                            <span className="text-muted">{q.points} คะแนน</span>
                          </div>
                          <p className="mt-1.5 line-clamp-2 text-xs text-foreground">
                            {q.prompt_latex}
                          </p>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteQuestion(q)}
                          className="rounded-lg p-1 text-muted hover:text-red-500 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </section>

          {/* Question Editor + Live Random Preview */}
          <section className="rounded-2xl border border-border bg-surface p-5 shadow-xs lg:col-span-8">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-heading text-lg font-bold text-foreground">
                {qForm.id ? "แก้ไขข้อคำถาม" : "เพิ่มข้อคำถามใหม่"}
              </h2>
              <div className="flex flex-wrap gap-1.5">
                {DYNAMIC_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => applyPreset(preset)}
                    className="inline-flex items-center gap-1 rounded-full border border-border bg-surface-muted px-2.5 py-1 text-[11px] font-medium text-foreground hover:border-accent hover:text-accent cursor-pointer"
                  >
                    <Sparkles className="h-3 w-3 text-accent" />
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <form onSubmit={handleSaveQuestion} className="mt-4 space-y-4">
              <div className="grid gap-3 sm:grid-cols-12">
                <div className="sm:col-span-4">
                  <label className="mb-1 block text-xs font-medium text-muted">
                    รูปแบบข้อสอบ
                  </label>
                  <select
                    value={qForm.q_type}
                    onChange={(e) =>
                      setQForm((p) => ({
                        ...p,
                        q_type: e.target.value as QuestionType,
                      }))
                    }
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground"
                  >
                    <option value="mc">ปรนัย 4 ตัวเลือก (mc)</option>
                    <option value="fill">เติมคำตอบตรวจอัตโนมัติ (fill)</option>
                    <option value="step">แสดงขั้นตอนเติมคำอัตโนมัติ (step)</option>
                    <option value="photo">อัปโหลดรูปสมุดแสดงวิธีทำ (photo)</option>
                  </select>
                </div>

                <div className="sm:col-span-3">
                  <label className="mb-1 block text-xs font-medium text-muted">
                    ระดับความยาก
                  </label>
                  <select
                    value={qForm.difficulty_level}
                    onChange={(e) =>
                      setQForm((p) => ({
                        ...p,
                        difficulty_level: normalizeDifficultyLevel(e.target.value),
                      }))
                    }
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground"
                  >
                    <option value={1}>L1 • ปูพื้นฐาน</option>
                    <option value={2}>L2 • มาตรฐาน สสวท.</option>
                    <option value={3}>L3 • ท้าทาย/ติวสอบ</option>
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-medium text-muted">
                    คะแนนเต็ม
                  </label>
                  <input
                    type="number"
                    min={0.5}
                    step={0.5}
                    value={qForm.points}
                    onChange={(e) =>
                      setQForm((p) => ({ ...p, points: e.target.value }))
                    }
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground"
                  />
                </div>

                <div className="sm:col-span-3">
                  <label className="mb-1 flex items-center gap-1 text-xs font-medium text-muted">
                    <ImageIcon className="h-3.5 w-3.5" />
                    URL รูปกราฟ
                  </label>
                  <input
                    type="url"
                    value={qForm.graph_image_url}
                    onChange={(e) =>
                      setQForm((p) => ({ ...p, graph_image_url: e.target.value }))
                    }
                    placeholder="https://..."
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-muted">
                  โจทย์คำถาม (รองรับ KaTeX `$...$` และตัวแปรสุ่ม `{"{{a}}"}`, `{"{{b}}"}`)
                </label>
                <textarea
                  rows={3}
                  required
                  value={qForm.prompt_latex}
                  onChange={(e) =>
                    setQForm((p) => ({ ...p, prompt_latex: e.target.value }))
                  }
                  placeholder="เช่น จงแก้สมการ ${{a}}x + {{b}} = {{c}}$ เพื่อหาค่า $x$"
                  className="w-full rounded-xl border border-border bg-background p-3 text-sm text-foreground"
                />
              </div>

              {/* Dynamic Math Parameters JSON */}
              <div className="rounded-xl border border-border bg-background p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-semibold text-foreground">
                    Dynamic Math Parameters (สุ่มตัวเลขอัตโนมัติรายบุคคล)
                  </label>
                  <button
                    type="button"
                    onClick={() => setPreviewSeed(`seed-${Date.now()}`)}
                    className="inline-flex items-center gap-1 rounded-lg bg-accent-soft px-2.5 py-1 text-xs font-semibold text-accent hover:bg-accent/20 cursor-pointer"
                  >
                    <Dices className="h-3.5 w-3.5" />
                    สุ่มทดลองดูโจทย์จริง
                  </button>
                </div>
                <textarea
                  rows={5}
                  spellCheck={false}
                  value={qForm.param_template_raw}
                  onChange={(e) =>
                    setQForm((p) => ({ ...p, param_template_raw: e.target.value }))
                  }
                  className="mt-2 w-full rounded-lg border border-border bg-surface p-2.5 font-mono text-xs text-foreground"
                />
                {livePreview.parseError ? (
                  <p className="mt-1 text-xs text-red-500">
                    {livePreview.parseError}
                  </p>
                ) : null}
              </div>

              {/* Type-specific Answer Key Config */}
              {qForm.q_type === "mc" ? (
                <div className="space-y-2 rounded-xl border border-border bg-background p-3.5">
                  <p className="text-xs font-semibold text-foreground">
                    ตัวเลือก 4 ข้อ (เลือกวงกลมหน้าข้อที่ถูกต้อง — ระบบจะสลับลำดับให้เด็กอัตโนมัติ)
                  </p>
                  {qForm.choices.map((choice, idx) => (
                    <div key={choice.id} className="flex items-center gap-2">
                      <input
                        type="radio"
                        name="correct-choice"
                        checked={qForm.correct_choice_id === choice.id}
                        onChange={() =>
                          setQForm((p) => ({ ...p, correct_choice_id: choice.id }))
                        }
                        className="h-4 w-4 accent-accent"
                      />
                      <input
                        type="text"
                        required
                        value={choice.label_latex}
                        onChange={(e) =>
                          setQForm((p) => ({
                            ...p,
                            choices: p.choices.map((c, i) =>
                              i === idx ? { ...c, label_latex: e.target.value } : c
                            ),
                          }))
                        }
                        placeholder={`ตัวเลือกที่ ${idx + 1} (รองรับ KaTeX และ {{var}})`}
                        className="flex-1 rounded-lg border border-border bg-surface px-3 py-1.5 text-sm text-foreground"
                      />
                    </div>
                  ))}
                </div>
              ) : null}

              {qForm.q_type === "fill" ? (
                <div className="grid gap-3 rounded-xl border border-border bg-background p-3.5 sm:grid-cols-12">
                  <div className="sm:col-span-8">
                    <label className="mb-1 block text-xs font-semibold text-foreground">
                      สูตร/ค่าคำตอบที่ถูกต้อง (เช่น `x` หรือ `(c - b) / a` หรือ `12`)
                    </label>
                    <input
                      type="text"
                      required
                      value={qForm.fill_expression}
                      onChange={(e) =>
                        setQForm((p) => ({ ...p, fill_expression: e.target.value }))
                      }
                      placeholder="x"
                      className="w-full rounded-lg border border-border bg-surface px-3 py-2 font-mono text-sm text-foreground"
                    />
                  </div>
                  <div className="sm:col-span-4">
                    <label className="mb-1 block text-xs font-semibold text-foreground">
                      ค่าคลาดเคลื่อนที่ยอมรับได้
                    </label>
                    <input
                      type="number"
                      step="0.001"
                      min="0"
                      value={qForm.fill_tolerance}
                      onChange={(e) =>
                        setQForm((p) => ({ ...p, fill_tolerance: e.target.value }))
                      }
                      className="w-full rounded-lg border border-border bg-surface px-3 py-2 font-mono text-sm text-foreground"
                    />
                  </div>
                </div>
              ) : null}

              {qForm.q_type === "step" ? (
                <div className="space-y-2.5 rounded-xl border border-border bg-background p-3.5">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold text-foreground">
                      ขั้นตอนเติมคำตอบอัตโนมัติ (Step-by-step)
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        setQForm((p) => ({
                          ...p,
                          steps: [
                            ...p.steps,
                            {
                              id: `s${p.steps.length + 1}`,
                              label_latex: `ขั้นที่ ${p.steps.length + 1}:`,
                              expression: "",
                              tolerance: 0.01,
                            },
                          ],
                        }))
                      }
                      className="inline-flex items-center gap-1 rounded-lg bg-surface-muted px-2.5 py-1 text-xs font-semibold text-foreground hover:bg-border cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      เพิ่มขั้นตอน
                    </button>
                  </div>

                  {qForm.steps.map((step, idx) => (
                    <div
                      key={step.id}
                      className="grid gap-2 sm:grid-cols-12 items-center"
                    >
                      <input
                        type="text"
                        value={step.label_latex}
                        onChange={(e) =>
                          setQForm((p) => ({
                            ...p,
                            steps: p.steps.map((s, i) =>
                              i === idx ? { ...s, label_latex: e.target.value } : s
                            ),
                          }))
                        }
                        placeholder="ข้อความนำหน้าช่องเติม เช่น ขั้นที่ 1: {{a}}x ="
                        className="sm:col-span-7 rounded-lg border border-border bg-surface px-3 py-1.5 text-xs text-foreground"
                      />
                      <input
                        type="text"
                        value={step.expression}
                        onChange={(e) =>
                          setQForm((p) => ({
                            ...p,
                            steps: p.steps.map((s, i) =>
                              i === idx ? { ...s, expression: e.target.value } : s
                            ),
                          }))
                        }
                        placeholder="สูตรคำตอบ เช่น c - b"
                        className="sm:col-span-4 rounded-lg border border-border bg-surface px-3 py-1.5 font-mono text-xs text-foreground"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setQForm((p) => ({
                            ...p,
                            steps: p.steps.filter((_, i) => i !== idx),
                          }))
                        }
                        className="sm:col-span-1 text-muted hover:text-red-500 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              ) : null}

              {qForm.q_type === "photo" ? (
                <div className="space-y-2 rounded-xl border border-amber-500/30 bg-amber-500/5 p-3.5">
                  <label className="block text-xs font-semibold text-foreground">
                    เกณฑ์การให้คะแนน / รูบริกสำหรับ Gemini AI และคุณครู (รองรับ KaTeX และ {"{{var}}"})
                  </label>
                  <textarea
                    rows={3}
                    value={qForm.photo_rubric}
                    onChange={(e) =>
                      setQForm((p) => ({ ...p, photo_rubric: e.target.value }))
                    }
                    placeholder="เช่น เกณฑ์ 5 คะแนน: ตั้งสมการถูก (2 คะแนน), ย้ายข้างและคำนวณถูก (2 คะแนน), สรุปคำตอบพร้อมหน่วย (1 คะแนน)"
                    className="w-full rounded-lg border border-border bg-surface p-2.5 text-sm text-foreground"
                  />
                  <p className="text-[11px] text-muted">
                    ระบบจะสร้างโค้ดมุมกระดาษ (เช่น #M2-84K) และย่อรูปฝั่งมือถือให้ ≤ 150 KB อัตโนมัติก่อนอัปโหลดขึ้น bucket student-work
                  </p>
                </div>
              ) : null}

              <div>
                <label className="mb-1 block text-xs font-medium text-muted">
                  คำอธิบายเฉลย (แสดงเมื่อครูกดปุ่ม &quot;เปิดเฉลยทั้งห้อง&quot;)
                </label>
                <input
                  type="text"
                  value={qForm.explanation_latex}
                  onChange={(e) =>
                    setQForm((p) => ({ ...p, explanation_latex: e.target.value }))
                  }
                  placeholder="อธิบายวิธีคิด (รองรับ KaTeX และ {{var}})"
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground"
                />
              </div>

              {/* Live Preview Box */}
              <div className="rounded-xl border border-accent/30 bg-accent-soft/30 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-accent">
                    พรีวิวโจทย์หลังสุ่มตัวเลข (Live Student View)
                  </span>
                  {Object.keys(livePreview.vars).length > 0 ? (
                    <span className="font-mono text-[11px] text-muted">
                      ตัวแปรที่สุ่มได้:{" "}
                      {Object.entries(livePreview.vars)
                        .map(([k, v]) => `${k}=${v}`)
                        .join(", ")}
                    </span>
                  ) : null}
                </div>

                <div className="mt-2.5 text-sm text-foreground">
                  <MathRenderer content={livePreview.rendered.prompt_latex} />
                </div>

                {livePreview.rendered.choices.length > 0 && qForm.q_type === "mc" ? (
                  <div className="mt-2.5 grid gap-1.5 sm:grid-cols-2">
                    {livePreview.rendered.choices.map((c, idx) => (
                      <div
                        key={c.id}
                        className={`rounded-lg border px-2.5 py-1.5 text-xs ${
                          c.id === qForm.correct_choice_id
                            ? "border-emerald-500/40 bg-emerald-500/10"
                            : "border-border bg-surface"
                        }`}
                      >
                        <span className="mr-1.5 font-bold">{idx + 1}.</span>
                        <MathRenderer content={c.label_latex} className="inline" />
                      </div>
                    ))}
                  </div>
                ) : null}

                <p className="mt-2.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                  เฉลยที่คำนวณอัตโนมัติ: {livePreview.graded.correct_display}
                </p>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={busyAction === "save-question"}
                  className="inline-flex items-center gap-2 rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-white hover:bg-accent-hover disabled:opacity-50 cursor-pointer"
                >
                  {busyAction === "save-question" ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="h-4 w-4" />
                  )}
                  {qForm.id ? "บันทึกการแก้ไขข้อนี้" : "บันทึกข้อคำถาม"}
                </button>
              </div>
            </form>
          </section>
        </div>
      ) : null}
    </div>
  );
}
