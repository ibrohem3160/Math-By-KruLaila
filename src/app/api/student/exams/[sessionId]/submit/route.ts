import { NextResponse, type NextRequest, connection } from "next/server";
import { getVerifiedStudentSession } from "@/lib/auth/student";
import {
  createServiceRoleClient,
  hasServiceRoleKey,
} from "@/lib/supabase/admin";
import {
  gradeQuestionAnswer,
  type QuestionRecord,
  type RenderedParamsRecord,
  type StudentResponseJson,
} from "@/lib/exam-engine";
import { loadStudentExamState } from "@/lib/exam-server";

const NO_CACHE = { "Cache-Control": "no-store, max-age=0" };

interface AnswerRow {
  id: string;
  question_id: string;
  rendered_params_json: RenderedParamsRecord;
  student_response_json: StudentResponseJson;
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ sessionId: string }> }
) {
  await connection();
  const { sessionId } = await context.params;

  const auth = await getVerifiedStudentSession();
  if (auth.status !== "authenticated") {
    return NextResponse.json(
      { error: "กรุณาเข้าสู่ระบบนักเรียนก่อน", reason: auth.status },
      { status: 401, headers: NO_CACHE }
    );
  }

  if (!hasServiceRoleKey()) {
    return NextResponse.json(
      { error: "ยังไม่ได้ตั้งค่า SUPABASE_SERVICE_ROLE_KEY" },
      { status: 503, headers: NO_CACHE }
    );
  }

  let body: { attempt_id?: unknown };
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  const attemptId =
    typeof body.attempt_id === "string" ? body.attempt_id.trim() : "";

  const db = createServiceRoleClient();
  const { data: attempt } = await db
    .from("exam_attempts")
    .select("id, status, session_id, student_id")
    .eq("id", attemptId)
    .eq("session_id", sessionId)
    .eq("student_id", auth.student.id)
    .maybeSingle();

  if (!attempt) {
    return NextResponse.json({ error: "ไม่พบรอบการสอบนี้" }, { status: 404 });
  }

  if (attempt.status !== "in_progress") {
    const stateResult = await loadStudentExamState(sessionId, auth.student);
    return NextResponse.json(stateResult.state, {
      status: 200,
      headers: NO_CACHE,
    });
  }

  const { data: sessionRow } = await db
    .from("exam_sessions")
    .select("exam_id")
    .eq("id", sessionId)
    .single();

  if (!sessionRow) {
    return NextResponse.json({ error: "ไม่พบห้องสอบ" }, { status: 404 });
  }

  const [{ data: questions }, { data: answers }] = await Promise.all([
    db
      .from("questions")
      .select("*")
      .eq("exam_id", sessionRow.exam_id)
      .returns<QuestionRecord[]>(),
    db
      .from("answers")
      .select("id, question_id, rendered_params_json, student_response_json")
      .eq("attempt_id", attemptId)
      .returns<AnswerRow[]>(),
  ]);

  const questionMap = new Map((questions ?? []).map((q) => [q.id, q]));

  let totalScore = 0;
  let hasPhotoQuestions = false;

  for (const ans of answers ?? []) {
    const q = questionMap.get(ans.question_id);
    if (!q) continue;

    if (q.q_type === "photo") {
      hasPhotoQuestions = true;
      continue;
    }

    const graded = gradeQuestionAnswer(
      q,
      ans.rendered_params_json,
      ans.student_response_json
    );
    totalScore += graded.earned_score;

    await db
      .from("answers")
      .update({
        final_score: graded.earned_score,
        is_graded: true,
      })
      .eq("id", ans.id);
  }

  totalScore = Math.round(totalScore * 100) / 100;

  await db
    .from("exam_attempts")
    .update({
      status: hasPhotoQuestions ? "submitted" : "graded",
      total_score: totalScore,
      submitted_at: new Date().toISOString(),
    })
    .eq("id", attemptId);

  const stateResult = await loadStudentExamState(sessionId, auth.student);
  return NextResponse.json(stateResult.state, {
    status: 200,
    headers: NO_CACHE,
  });
}
