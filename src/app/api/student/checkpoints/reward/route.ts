import { NextResponse, type NextRequest, connection } from "next/server";
import { cookies } from "next/headers";
import { getVerifiedStudentSession } from "@/lib/auth/student";
import {
  createServiceRoleClient,
  hasServiceRoleKey,
} from "@/lib/supabase/admin";
import { parseCheckpoints } from "@/lib/curriculum";

const NO_CACHE = { "Cache-Control": "no-store, max-age=0" };
const CHECKPOINT_COOKIE = "krulaila_cp_done";

export async function POST(request: NextRequest) {
  await connection();

  const session = await getVerifiedStudentSession();
  if (session.status !== "authenticated") {
    return NextResponse.json(
      {
        error:
          session.status === "session_replaced"
            ? "บัญชีถูกเข้าสู่ระบบจากอุปกรณ์อื่น"
            : "กรุณาเข้าสู่ระบบนักเรียนก่อนรับ EXP",
        reason: session.status,
      },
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
    lesson_id?: unknown;
    checkpoint_id?: unknown;
    selected_index?: unknown;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "ข้อมูลไม่ถูกต้อง" }, { status: 400 });
  }

  const lessonId =
    typeof body.lesson_id === "string" ? body.lesson_id.trim() : "";
  const checkpointId =
    typeof body.checkpoint_id === "string" ? body.checkpoint_id.trim() : "";
  const selectedIndex = Number(body.selected_index);

  if (!lessonId || !checkpointId || !Number.isInteger(selectedIndex)) {
    return NextResponse.json(
      { error: "ข้อมูลคำถาม Checkpoint ไม่ครบถ้วน" },
      { status: 400 }
    );
  }

  const supabase = createServiceRoleClient();
  const { data: lesson, error: lessonError } = await supabase
    .from("lessons")
    .select("id, checkpoints_json")
    .eq("id", lessonId)
    .eq("is_published", true)
    .maybeSingle<{ id: string; checkpoints_json: unknown }>();

  if (lessonError || !lesson) {
    return NextResponse.json({ error: "ไม่พบบทเรียนนี้" }, { status: 404 });
  }

  const checkpoints = parseCheckpoints(lesson.checkpoints_json);
  const checkpoint = checkpoints.find((cp) => cp.id === checkpointId);

  if (!checkpoint) {
    return NextResponse.json(
      { error: "ไม่พบคำถาม Checkpoint นี้ในบทเรียน" },
      { status: 404 }
    );
  }

  if (checkpoint.correct_index !== selectedIndex) {
    return NextResponse.json(
      {
        ok: false,
        correct: false,
        message: "คำตอบยังไม่ถูกต้อง ลองคิดใหม่อีกครั้งนะ!",
      },
      { status: 200, headers: NO_CACHE }
    );
  }

  // ป้องกันการกดรับ EXP ซ้ำสำหรับ Checkpoint เดิมภายในเบราว์เซอร์เดียวกัน
  const cookieStore = await cookies();
  const cpKey = `${session.student.id}:${lessonId}:${checkpointId}`;
  const rawDone = cookieStore.get(CHECKPOINT_COOKIE)?.value ?? "";
  const doneSet = new Set(
    rawDone
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
  );

  if (doneSet.has(cpKey)) {
    return NextResponse.json(
      {
        ok: true,
        correct: true,
        already_claimed: true,
        exp_awarded: 0,
        total_exp: session.student.exp_points,
        explanation_latex: checkpoint.explanation_latex ?? null,
      },
      { status: 200, headers: NO_CACHE }
    );
  }

  const rewardExp = Math.min(50, Math.max(1, checkpoint.exp_reward));
  const nextExp = session.student.exp_points + rewardExp;

  const { error: updateError } = await supabase
    .from("students")
    .update({ exp_points: nextExp })
    .eq("id", session.student.id);

  if (updateError) {
    return NextResponse.json(
      { error: "ไม่สามารถอัปเดตคะแนน EXP ได้ในขณะนี้" },
      { status: 500, headers: NO_CACHE }
    );
  }

  doneSet.add(cpKey);
  const nextCookieVal = Array.from(doneSet).slice(-60).join(",");

  const response = NextResponse.json(
    {
      ok: true,
      correct: true,
      exp_awarded: rewardExp,
      total_exp: nextExp,
      explanation_latex: checkpoint.explanation_latex ?? null,
    },
    { status: 200, headers: NO_CACHE }
  );

  response.cookies.set(CHECKPOINT_COOKIE, nextCookieVal, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });

  return response;
}
