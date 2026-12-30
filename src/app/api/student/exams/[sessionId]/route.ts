import { NextResponse, connection } from "next/server";
import { getVerifiedStudentSession } from "@/lib/auth/student";
import { loadStudentExamState } from "@/lib/exam-server";

const NO_CACHE = { "Cache-Control": "no-store, max-age=0" };

export async function GET(
  _request: Request,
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

  const result = await loadStudentExamState(sessionId, auth.student);
  if (!result.state) {
    return NextResponse.json(
      { error: result.error ?? "ไม่พบห้องสอบ" },
      { status: result.statusCode ?? 404, headers: NO_CACHE }
    );
  }

  return NextResponse.json(result.state, { status: 200, headers: NO_CACHE });
}
