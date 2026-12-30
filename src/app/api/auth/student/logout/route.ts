import { NextResponse, connection } from "next/server";
import { cookies } from "next/headers";
import {
  STUDENT_SESSION_COOKIE,
  clearStudentSessionCookie,
  parseSessionCookieValue,
} from "@/lib/auth/student";
import {
  createServiceRoleClient,
  hasServiceRoleKey,
} from "@/lib/supabase/admin";

export async function POST() {
  await connection();

  const cookieStore = await cookies();
  const parsed = parseSessionCookieValue(
    cookieStore.get(STUDENT_SESSION_COOKIE)?.value
  );

  // ล้าง active_session_token เฉพาะเมื่อตรงกับ token ของเครื่องนี้ เพื่อไม่ให้เครื่องเก่าที่ถูกดีดออกล้างเซสชันเครื่องใหม่
  if (parsed && hasServiceRoleKey()) {
    const supabase = createServiceRoleClient();
    await supabase
      .from("students")
      .update({ active_session_token: null })
      .eq("id", parsed.studentId)
      .eq("active_session_token", parsed.token);
  }

  const response = NextResponse.json(
    { ok: true },
    { status: 200, headers: { "Cache-Control": "no-store, max-age=0" } }
  );
  clearStudentSessionCookie(response);
  return response;
}
