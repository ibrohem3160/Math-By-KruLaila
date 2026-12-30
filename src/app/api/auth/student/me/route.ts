import { NextResponse, connection } from "next/server";
import {
  clearStudentSessionCookie,
  getVerifiedStudentSession,
} from "@/lib/auth/student";

const NO_CACHE = { "Cache-Control": "no-store, max-age=0" };

export async function GET() {
  await connection();

  const result = await getVerifiedStudentSession();

  if (result.status === "authenticated") {
    return NextResponse.json(
      { ok: true, student: result.student },
      { status: 200, headers: NO_CACHE }
    );
  }

  if (result.status === "session_replaced") {
    const response = NextResponse.json(
      {
        ok: false,
        reason: "session_replaced",
        message:
          "บัญชีของคุณมีการเข้าสู่ระบบจากอุปกรณ์อื่น ระบบจึงออกจากระบบบนเครื่องนี้โดยอัตโนมัติ",
      },
      { status: 401, headers: NO_CACHE }
    );
    clearStudentSessionCookie(response);
    return response;
  }

  if (result.status === "unconfigured") {
    return NextResponse.json(
      {
        ok: false,
        reason: "unconfigured",
        message: "ยังไม่ได้ตั้งค่า SUPABASE_SERVICE_ROLE_KEY",
      },
      { status: 503, headers: NO_CACHE }
    );
  }

  const response = NextResponse.json(
    { ok: false, reason: "unauthenticated" },
    { status: 401, headers: NO_CACHE }
  );
  clearStudentSessionCookie(response);
  return response;
}
