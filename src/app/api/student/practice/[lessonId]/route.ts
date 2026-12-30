import { NextResponse, type NextRequest, connection } from "next/server";
import { getVerifiedAdmin } from "@/lib/auth/admin";
import { getVerifiedStudentSession } from "@/lib/auth/student";
import { getCrossGradeLibraryEnabled } from "@/lib/curriculum-server";
import {
  createServiceRoleClient,
  hasServiceRoleKey,
} from "@/lib/supabase/admin";
import {
  generateDynamicParams,
  gradeQuestionAnswer,
  renderQuestionForStudent,
  shuffleWithSeed,
  type QuestionRecord,
  type RenderedParamsRecord,
  type StudentResponseJson,
} from "@/lib/exam-engine";
import { normalizeDifficultyLevel, type DifficultyLevel } from "@/lib/difficulty";

const NO_CACHE = { "Cache-Control": "no-store, max-age=0" };

async function authorizeLessonPractice(lessonId: string) {
  const [studentAuth, admin, crossGradeEnabled] = await Promise.all([
    getVerifiedStudentSession(),
    getVerifiedAdmin(),
    getCrossGradeLibraryEnabled(),
  ]);

  if (studentAuth.status !== "authenticated" && !admin) {
    return {
      errorResponse: NextResponse.json(
        { error: "กรุณาเข้าสู่ระบบก่อนใช้งานโหมดฝึกหัด" },
        { status: 401, headers: NO_CACHE }
      ),
    };
  }

  if (!hasServiceRoleKey()) {
    return {
      errorResponse: NextResponse.json(
        { error: "ยังไม่ได้ตั้งค่า SUPABASE_SERVICE_ROLE_KEY" },
        { status: 503, headers: NO_CACHE }
      ),
    };
  }

  const db = createServiceRoleClient();
  const { data: lesson } = await db
    .from("lessons")
    .select("id, is_published, subjects ( grade_level )")
    .eq("id", lessonId)
    .maybeSingle();

  if (!lesson) {
    return {
      errorResponse: NextResponse.json(
        { error: "ไม่พบบทเรียนนี้" },
        { status: 404, headers: NO_CACHE }
      ),
    };
  }

  if (!admin && !lesson.is_published) {
    return {
      errorResponse: NextResponse.json(
        { error: "บทเรียนนี้ยังไม่เผยแพร่" },
        { status: 403, headers: NO_CACHE }
      ),
    };
  }

  if (!admin && studentAuth.status === "authenticated") {
    const subj = Array.isArray(lesson.subjects)
      ? lesson.subjects[0]
      : lesson.subjects;
    const lessonGrade = subj?.grade_level ?? null;
    const studentGrade = studentAuth.student.classroom?.grade_level ?? null;
    if (
      lessonGrade !== null &&
      studentGrade !== null &&
      lessonGrade !== studentGrade &&
      !crossGradeEnabled
    ) {
      return {
        errorResponse: NextResponse.json(
          { error: "คลังทบทวนข้ามระดับชั้นปิดใช้งานอยู่" },
          { status: 403, headers: NO_CACHE }
        ),
      };
    }
  }

  const userKey = admin
    ? `admin:${admin.id}`
    : studentAuth.status === "authenticated"
      ? `student:${studentAuth.student.id}`
      : "anon";

  return { db, userKey };
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ lessonId: string }> }
) {
  await connection();
  const { lessonId } = await context.params;
  const auth = await authorizeLessonPractice(lessonId);
  if ("errorResponse" in auth) return auth.errorResponse;

  const levelParam = request.nextUrl.searchParams.get("level") ?? "all";
  const seedParam = request.nextUrl.searchParams.get("seed")?.trim() || "1";

  const { data: exams } = await auth.db
    .from("exams")
    .select("id")
    .eq("lesson_id", lessonId);

  const examIds = (exams ?? []).map((e) => e.id as string);
  if (examIds.length === 0) {
    return NextResponse.json(
      {
        questions: [],
        counts: { all: 0, level_1: 0, level_2: 0, level_3: 0 },
      },
      { status: 200, headers: NO_CACHE }
    );
  }

  // เฉพาะข้อที่ตรวจอัตโนมัติได้ในโหมดฝึกหัด (mc, fill, step) — ไม่เปิดเผย answer_key_json
  const { data: rawQuestions, error } = await auth.db
    .from("questions")
    .select("*")
    .in("exam_id", examIds)
    .in("q_type", ["mc", "fill", "step"])
    .order("difficulty_level", { ascending: true })
    .order("sort_order", { ascending: true })
    .returns<QuestionRecord[]>();

  if (error) {
    return NextResponse.json(
      { error: "ไม่สามารถโหลดโจทย์ฝึกหัดได้" },
      { status: 500, headers: NO_CACHE }
    );
  }

  const allQuestions = rawQuestions ?? [];
  const counts = {
    all: allQuestions.length,
    level_1: 0,
    level_2: 0,
    level_3: 0,
  };

  for (const q of allQuestions) {
    const lvl = normalizeDifficultyLevel(q.difficulty_level);
    if (lvl === 1) counts.level_1 += 1;
    else if (lvl === 3) counts.level_3 += 1;
    else counts.level_2 += 1;
  }

  let filtered = allQuestions;
  if (levelParam === "1" || levelParam === "2" || levelParam === "3") {
    const targetLevel = Number(levelParam) as DifficultyLevel;
    filtered = allQuestions.filter(
      (q) => normalizeDifficultyLevel(q.difficulty_level) === targetLevel
    );
  }

  const rendered = filtered.slice(0, 15).map((q, index) => {
    const seedKey = `practice:${auth.userKey}:${q.id}:${seedParam}`;
    const vars = generateDynamicParams(q.param_template_json, seedKey);
    const choiceOrder =
      q.q_type === "mc" && Array.isArray(q.choices_json)
        ? shuffleWithSeed(
            q.choices_json.map((c) => c.id),
            `${seedKey}:choices`
          )
        : undefined;

    const renderedParams: RenderedParamsRecord = {
      vars,
      question_order: index + 1,
      ...(choiceOrder ? { choice_order: choiceOrder } : {}),
    };

    const studentView = renderQuestionForStudent(q, renderedParams, {});
    return {
      ...studentView,
      difficulty_level: normalizeDifficultyLevel(q.difficulty_level),
      rendered_params: renderedParams,
    };
  });

  return NextResponse.json(
    { questions: rendered, counts },
    { status: 200, headers: NO_CACHE }
  );
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ lessonId: string }> }
) {
  await connection();
  const { lessonId } = await context.params;
  const auth = await authorizeLessonPractice(lessonId);
  if ("errorResponse" in auth) return auth.errorResponse;

  let body: {
    question_id?: unknown;
    rendered_params?: unknown;
    response?: unknown;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "ข้อมูลไม่ถูกต้อง" }, { status: 400 });
  }

  const questionId =
    typeof body.question_id === "string" ? body.question_id.trim() : "";
  if (!questionId) {
    return NextResponse.json(
      { error: "กรุณาระบุรหัสข้อคำถาม" },
      { status: 400 }
    );
  }

  const { data: question } = await auth.db
    .from("questions")
    .select("*, exams!inner ( lesson_id )")
    .eq("id", questionId)
    .eq("exams.lesson_id", lessonId)
    .maybeSingle<QuestionRecord>();

  if (!question) {
    return NextResponse.json(
      { error: "ไม่พบข้อคำถามนี้ในบทเรียน" },
      { status: 404 }
    );
  }

  const rawParams =
    body.rendered_params && typeof body.rendered_params === "object"
      ? (body.rendered_params as RenderedParamsRecord)
      : { vars: {}, question_order: 1 };
  const safeResponse =
    body.response && typeof body.response === "object"
      ? (body.response as StudentResponseJson)
      : {};

  const review = gradeQuestionAnswer(question, rawParams, safeResponse);
  return NextResponse.json({ review }, { status: 200, headers: NO_CACHE });
}
