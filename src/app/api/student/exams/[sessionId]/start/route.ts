import { NextResponse, type NextRequest, connection } from "next/server";
import { getVerifiedStudentSession } from "@/lib/auth/student";
import {
  createServiceRoleClient,
  hasServiceRoleKey,
} from "@/lib/supabase/admin";
import {
  generateDynamicParams,
  generatePaperCode,
  shuffleWithSeed,
  type QuestionRecord,
  type RenderedParamsRecord,
} from "@/lib/exam-engine";
import { parseLevelMix, selectQuestionsByLevelMix } from "@/lib/difficulty";
import { loadStudentExamState } from "@/lib/exam-server";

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

  let body: { room_code?: unknown };
  try {
    body = await request.json();
  } catch {
    body = {};
  }
  const roomCode =
    typeof body.room_code === "string" ? body.room_code.trim() : "";

  const db = createServiceRoleClient();
  const { data: sessionRow, error: sessError } = await db
    .from("exam_sessions")
    .select(
      `
      id,
      exam_id,
      classroom_id,
      room_code_4digit,
      is_open,
      exams (
        id,
        exam_type,
        max_attempts,
        level_mix_json
      )
    `
    )
    .eq("id", sessionId)
    .maybeSingle();

  if (sessError || !sessionRow) {
    return NextResponse.json({ error: "ไม่พบห้องสอบนี้" }, { status: 404 });
  }

  if (auth.student.classroom?.id !== sessionRow.classroom_id) {
    return NextResponse.json(
      { error: "ห้องสอบนี้ไม่ได้เปิดสำหรับห้องเรียนของคุณ" },
      { status: 403 }
    );
  }

  const examInfo = Array.isArray(sessionRow.exams)
    ? sessionRow.exams[0]
    : sessionRow.exams;
  if (!examInfo) {
    return NextResponse.json({ error: "ไม่พบชุดข้อสอบ" }, { status: 404 });
  }

  const { data: existingAttempts } = await db
    .from("exam_attempts")
    .select("id, attempt_no, status")
    .eq("session_id", sessionId)
    .eq("student_id", auth.student.id)
    .order("attempt_no", { ascending: true });

  const attempts = existingAttempts ?? [];
  const inProgress = attempts.find((a) => a.status === "in_progress");

  // หากมีรอบที่กำลังทำค้างอยู่ ให้กลับไปทำต่อโดยไม่รีเซ็ต started_at
  if (inProgress) {
    const resumed = await loadStudentExamState(sessionId, auth.student);
    return NextResponse.json(resumed.state, { status: 200, headers: NO_CACHE });
  }

  if (!sessionRow.is_open) {
    return NextResponse.json(
      { error: "ขณะนี้คุณครูปิดรับการเข้าสอบแล้ว" },
      { status: 403 }
    );
  }

  if (roomCode !== sessionRow.room_code_4digit) {
    return NextResponse.json(
      { error: "รหัสเปิดห้องสอบ 4 หลักไม่ถูกต้อง กรุณาตรวจสอบกับคุณครู" },
      { status: 400 }
    );
  }

  const effectiveMaxAttempts =
    examInfo.exam_type === "post"
      ? Math.max(2, Number(examInfo.max_attempts) || 2)
      : Math.max(1, Number(examInfo.max_attempts) || 1);

  if (attempts.length >= effectiveMaxAttempts) {
    return NextResponse.json(
      {
        error: `คุณใช้สิทธิ์ทำข้อสอบครบ ${effectiveMaxAttempts} รอบแล้ว`,
      },
      { status: 400 }
    );
  }

  const { data: questions, error: qError } = await db
    .from("questions")
    .select("*")
    .eq("exam_id", examInfo.id)
    .order("sort_order", { ascending: true })
    .returns<QuestionRecord[]>();

  if (qError || !questions || questions.length === 0) {
    return NextResponse.json(
      { error: "ยังไม่มีข้อคำถามในชุดข้อสอบนี้ กรุณาแจ้งคุณครู" },
      { status: 400 }
    );
  }

  const nextAttemptNo = attempts.length + 1;
  const paperCode = generatePaperCode(auth.student.classroom?.grade_level);

  const { data: newAttempt, error: createAttemptError } = await db
    .from("exam_attempts")
    .insert({
      session_id: sessionId,
      student_id: auth.student.id,
      attempt_no: nextAttemptNo,
      paper_code: paperCode,
      status: "in_progress",
      started_at: new Date().toISOString(),
    })
    .select("id")
    .single();

  if (createAttemptError || !newAttempt) {
    return NextResponse.json(
      { error: "ไม่สามารถเริ่มทำข้อสอบได้ กรุณาลองใหม่อีกครั้ง" },
      { status: 500 }
    );
  }

  // เลือกข้อสอบตามสัดส่วนความยาก (level_mix_json) แล้วสุ่มลำดับข้อ/ตัวเลือก/ตัวเลขรายบุคคล
  const levelMix = parseLevelMix(
    (examInfo as { level_mix_json?: unknown }).level_mix_json
  );
  const selectedQuestions = selectQuestionsByLevelMix(
    questions,
    levelMix,
    `${newAttempt.id}:${auth.student.id}:mix`
  );
  const shuffledQuestions = shuffleWithSeed(
    selectedQuestions,
    `${newAttempt.id}:${auth.student.id}:order`
  );

  const initialAnswers = shuffledQuestions.map((q, index) => {
    const vars = generateDynamicParams(
      q.param_template_json,
      `${newAttempt.id}:${q.id}:${auth.student.id}`
    );

    const choiceOrder =
      q.q_type === "mc" && Array.isArray(q.choices_json)
        ? shuffleWithSeed(
            q.choices_json.map((c) => c.id),
            `${newAttempt.id}:${q.id}:choices`
          )
        : undefined;

    const renderedParams: RenderedParamsRecord = {
      vars,
      question_order: index + 1,
      ...(choiceOrder ? { choice_order: choiceOrder } : {}),
    };

    return {
      attempt_id: newAttempt.id,
      question_id: q.id,
      rendered_params_json: renderedParams,
      student_response_json: {},
      is_graded: false,
    };
  });

  const { error: answersInsertError } = await db
    .from("answers")
    .insert(initialAnswers);

  if (answersInsertError) {
    await db.from("exam_attempts").delete().eq("id", newAttempt.id);
    return NextResponse.json(
      { error: "ไม่สามารถเตรียมข้อสอบรายบุคคลได้ กรุณาลองใหม่" },
      { status: 500 }
    );
  }

  const stateResult = await loadStudentExamState(sessionId, auth.student);
  return NextResponse.json(stateResult.state, {
    status: 201,
    headers: NO_CACHE,
  });
}
