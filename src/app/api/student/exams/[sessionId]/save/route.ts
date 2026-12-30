import { NextResponse, type NextRequest, connection } from "next/server";
import { getVerifiedStudentSession } from "@/lib/auth/student";
import {
  createServiceRoleClient,
  hasServiceRoleKey,
} from "@/lib/supabase/admin";

const NO_CACHE = { "Cache-Control": "no-store, max-age=0" };

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ sessionId: string }> }
) {
  await connection();
  const { sessionId } = await context.params;

  const auth = await getVerifiedStudentSession();
  if (auth.status !== "authenticated") {
    return NextResponse.json(
      { error: "เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่", reason: auth.status },
      { status: 401, headers: NO_CACHE }
    );
  }

  if (!hasServiceRoleKey()) {
    return NextResponse.json(
      { error: "ยังไม่ได้ตั้งค่า SUPABASE_SERVICE_ROLE_KEY" },
      { status: 503, headers: NO_CACHE }
    );
  }

  let body: {
    attempt_id?: unknown;
    question_id?: unknown;
    response?: unknown;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "ข้อมูลไม่ถูกต้อง" }, { status: 400 });
  }

  const attemptId =
    typeof body.attempt_id === "string" ? body.attempt_id.trim() : "";
  const questionId =
    typeof body.question_id === "string" ? body.question_id.trim() : "";

  if (!attemptId || !questionId || typeof body.response !== "object") {
    return NextResponse.json(
      { error: "ข้อมูลการบันทึกคำตอบไม่ครบถ้วน" },
      { status: 400 }
    );
  }

  const db = createServiceRoleClient();
  const { data: attempt } = await db
    .from("exam_attempts")
    .select("id, status, student_id, session_id")
    .eq("id", attemptId)
    .eq("session_id", sessionId)
    .eq("student_id", auth.student.id)
    .maybeSingle();

  if (!attempt || attempt.status !== "in_progress") {
    return NextResponse.json(
      { error: "รอบการสอบนี้ปิดรับคำตอบแล้ว" },
      { status: 409 }
    );
  }

  const { error } = await db
    .from("answers")
    .update({
      student_response_json: body.response ?? {},
    })
    .eq("attempt_id", attemptId)
    .eq("question_id", questionId);

  if (error) {
    return NextResponse.json(
      { error: `บันทึกคำตอบไม่สำเร็จ: ${error.message}` },
      { status: 500, headers: NO_CACHE }
    );
  }

  return NextResponse.json(
    { ok: true, saved_at: new Date().toISOString() },
    { status: 200, headers: NO_CACHE }
  );
}
