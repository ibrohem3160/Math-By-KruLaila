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
      { error: "กรุณาเข้าสู่ระบบนักเรียนก่อน" },
      { status: 401, headers: NO_CACHE }
    );
  }

  if (!hasServiceRoleKey()) {
    return NextResponse.json({ ok: false }, { status: 503, headers: NO_CACHE });
  }

  let body: { attempt_id?: unknown; away_sec?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "ข้อมูลไม่ถูกต้อง" }, { status: 400 });
  }

  const attemptId =
    typeof body.attempt_id === "string" ? body.attempt_id.trim() : "";
  const awaySec = Math.min(
    3600,
    Math.max(0, Math.round(Number(body.away_sec) || 0))
  );

  if (!attemptId) {
    return NextResponse.json({ error: "ไม่พบรหัสรอบสอบ" }, { status: 400 });
  }

  const db = createServiceRoleClient();
  const { data: attempt } = await db
    .from("exam_attempts")
    .select("id, status, tab_switch_count, tab_away_sec")
    .eq("id", attemptId)
    .eq("session_id", sessionId)
    .eq("student_id", auth.student.id)
    .maybeSingle();

  if (!attempt || attempt.status !== "in_progress") {
    return NextResponse.json({ ok: false }, { status: 200, headers: NO_CACHE });
  }

  const nextCount = (Number(attempt.tab_switch_count) || 0) + 1;
  const nextAwaySec = (Number(attempt.tab_away_sec) || 0) + awaySec;

  await db
    .from("exam_attempts")
    .update({
      tab_switch_count: nextCount,
      tab_away_sec: nextAwaySec,
    })
    .eq("id", attemptId);

  return NextResponse.json(
    {
      ok: true,
      tab_switch_count: nextCount,
      tab_away_sec: nextAwaySec,
    },
    { status: 200, headers: NO_CACHE }
  );
}
