import { NextResponse, type NextRequest, connection } from "next/server";
import { requireAdminApi } from "@/lib/auth/admin";
import type { QuestionType } from "@/lib/exam-engine";
import { normalizeDifficultyLevel } from "@/lib/difficulty";

const NO_CACHE = { "Cache-Control": "no-store, max-age=0" };
const VALID_Q_TYPES = new Set<QuestionType>(["mc", "fill", "step", "photo"]);

async function syncExamQuestionsCount(
  db: Awaited<ReturnType<typeof requireAdminApi>> extends infer R
    ? R extends { db: infer D }
      ? D
      : never
    : never,
  examId: string
) {
  const { count } = await db
    .from("questions")
    .select("id", { count: "exact", head: true })
    .eq("exam_id", examId);

  if (typeof count === "number") {
    await db
      .from("exams")
      .update({ questions_count: count })
      .eq("id", examId);
  }
}

export async function GET(request: NextRequest) {
  await connection();
  const auth = await requireAdminApi();
  if ("errorResponse" in auth) return auth.errorResponse;

  const examId = request.nextUrl.searchParams.get("exam_id")?.trim();
  if (!examId) {
    return NextResponse.json(
      { questions: [] },
      { status: 200, headers: NO_CACHE }
    );
  }

  const { data, error } = await auth.db
    .from("questions")
    .select("*")
    .eq("exam_id", examId)
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });

  if (error) {
    return NextResponse.json(
      { error: `ไม่สามารถดึงข้อสอบได้: ${error.message}` },
      { status: 500, headers: NO_CACHE }
    );
  }

  return NextResponse.json(
    { questions: data ?? [] },
    { status: 200, headers: NO_CACHE }
  );
}

interface QuestionPayloadBody {
  id?: unknown;
  exam_id?: unknown;
  q_type?: unknown;
  prompt_latex?: unknown;
  param_template_json?: unknown;
  choices_json?: unknown;
  answer_key_json?: unknown;
  graph_image_url?: unknown;
  points?: unknown;
  sort_order?: unknown;
  difficulty_level?: unknown;
}

function parseQuestionBody(body: QuestionPayloadBody) {
  const examId = typeof body.exam_id === "string" ? body.exam_id.trim() : "";
  const qType =
    typeof body.q_type === "string" && VALID_Q_TYPES.has(body.q_type as QuestionType)
      ? (body.q_type as QuestionType)
      : null;
  const promptLatex =
    typeof body.prompt_latex === "string" ? body.prompt_latex.trim() : "";
  const points = Math.max(0, Number(body.points) || 1);
  const sortOrder = Number.isFinite(Number(body.sort_order))
    ? Math.floor(Number(body.sort_order))
    : 0;
  const graphImageUrl =
    typeof body.graph_image_url === "string" && body.graph_image_url.trim()
      ? body.graph_image_url.trim()
      : null;

  if (!examId || !qType || !promptLatex) {
    return {
      error: "กรุณาระบุชุดข้อสอบ ประเภทข้อสอบ และโจทย์คำถามให้ครบถ้วน",
    };
  }

  return {
    payload: {
      exam_id: examId,
      q_type: qType,
      prompt_latex: promptLatex,
      param_template_json:
        body.param_template_json && typeof body.param_template_json === "object"
          ? body.param_template_json
          : {},
      choices_json: Array.isArray(body.choices_json) ? body.choices_json : [],
      answer_key_json:
        body.answer_key_json && typeof body.answer_key_json === "object"
          ? body.answer_key_json
          : {},
      graph_image_url: graphImageUrl,
      points,
      sort_order: sortOrder,
      difficulty_level: normalizeDifficultyLevel(body.difficulty_level),
    },
  };
}

export async function POST(request: NextRequest) {
  await connection();
  const auth = await requireAdminApi();
  if ("errorResponse" in auth) return auth.errorResponse;

  let body: QuestionPayloadBody;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "ข้อมูลไม่ถูกต้อง" }, { status: 400 });
  }

  const parsed = parseQuestionBody(body);
  if ("error" in parsed) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  const { data, error } = await auth.db
    .from("questions")
    .insert(parsed.payload)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  await syncExamQuestionsCount(auth.db, parsed.payload.exam_id);
  return NextResponse.json({ question: data }, { status: 201, headers: NO_CACHE });
}

export async function PATCH(request: NextRequest) {
  await connection();
  const auth = await requireAdminApi();
  if ("errorResponse" in auth) return auth.errorResponse;

  let body: QuestionPayloadBody;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "ข้อมูลไม่ถูกต้อง" }, { status: 400 });
  }

  const id = typeof body.id === "string" ? body.id.trim() : "";
  if (!id) {
    return NextResponse.json(
      { error: "กรุณาระบุรหัสข้อคำถาม" },
      { status: 400 }
    );
  }

  const parsed = parseQuestionBody(body);
  if ("error" in parsed) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  const { data, error } = await auth.db
    .from("questions")
    .update(parsed.payload)
    .eq("id", id)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ question: data }, { status: 200, headers: NO_CACHE });
}

export async function DELETE(request: NextRequest) {
  await connection();
  const auth = await requireAdminApi();
  if ("errorResponse" in auth) return auth.errorResponse;

  const id = request.nextUrl.searchParams.get("id")?.trim();
  const examId = request.nextUrl.searchParams.get("exam_id")?.trim();
  if (!id) {
    return NextResponse.json(
      { error: "กรุณาระบุรหัสข้อคำถามที่ต้องการลบ" },
      { status: 400 }
    );
  }

  const { error } = await auth.db.from("questions").delete().eq("id", id);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  if (examId) {
    await syncExamQuestionsCount(auth.db, examId);
  }

  return NextResponse.json({ ok: true }, { status: 200, headers: NO_CACHE });
}
