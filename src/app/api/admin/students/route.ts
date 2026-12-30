import { NextResponse, type NextRequest, connection } from "next/server";
import { requireAdminApi } from "@/lib/auth/admin";
import { hashPin } from "@/lib/auth/student";

const NO_CACHE = { "Cache-Control": "no-store, max-age=0" };

interface StudentListRow {
  id: string;
  student_code: string;
  full_name: string;
  nickname: string | null;
  exp_points: number;
  active_session_token: string | null;
  last_login_at: string | null;
  created_at: string;
}

export async function GET(request: NextRequest) {
  await connection();
  const auth = await requireAdminApi();
  if ("errorResponse" in auth) return auth.errorResponse;

  const classroomId = request.nextUrl.searchParams.get("classroom_id")?.trim();
  if (!classroomId) {
    return NextResponse.json({ students: [] }, { status: 200, headers: NO_CACHE });
  }

  const { data, error } = await auth.db
    .from("students")
    .select(
      "id, student_code, full_name, nickname, exp_points, active_session_token, last_login_at, created_at"
    )
    .eq("classroom_id", classroomId)
    .order("student_code", { ascending: true })
    .returns<StudentListRow[]>();

  if (error) {
    return NextResponse.json(
      { error: `ไม่สามารถดึงรายชื่อนักเรียนได้: ${error.message}` },
      { status: 500, headers: NO_CACHE }
    );
  }

  // ไม่ส่ง raw active_session_token หรือ pin_hash กลับไปยัง browser
  const students = (data ?? []).map((row) => ({
    id: row.id,
    student_code: row.student_code,
    full_name: row.full_name,
    nickname: row.nickname,
    exp_points: row.exp_points,
    has_active_session: Boolean(row.active_session_token),
    last_login_at: row.last_login_at,
    created_at: row.created_at,
  }));

  return NextResponse.json({ students }, { status: 200, headers: NO_CACHE });
}

export async function POST(request: NextRequest) {
  await connection();
  const auth = await requireAdminApi();
  if ("errorResponse" in auth) return auth.errorResponse;

  let body: {
    classroom_id?: unknown;
    student_code?: unknown;
    full_name?: unknown;
    nickname?: unknown;
    pin?: unknown;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "ข้อมูลไม่ถูกต้อง" }, { status: 400 });
  }

  const classroomId =
    typeof body.classroom_id === "string" ? body.classroom_id.trim() : "";
  const studentCode =
    typeof body.student_code === "string" ? body.student_code.trim() : "";
  const fullName =
    typeof body.full_name === "string" ? body.full_name.trim() : "";
  const nickname =
    typeof body.nickname === "string" && body.nickname.trim()
      ? body.nickname.trim()
      : null;
  const pin = typeof body.pin === "string" ? body.pin.trim() : "1234";

  if (!classroomId || !studentCode || !fullName) {
    return NextResponse.json(
      { error: "กรุณากรอกห้องเรียน รหัสนักเรียน และชื่อ-นามสกุลให้ครบถ้วน" },
      { status: 400 }
    );
  }

  if (pin.length < 4 || pin.length > 12) {
    return NextResponse.json(
      { error: "รหัส PIN ต้องมีความยาว 4–12 ตัวอักษร" },
      { status: 400 }
    );
  }

  const pinHash = await hashPin(pin);

  const { data, error } = await auth.db
    .from("students")
    .insert({
      classroom_id: classroomId,
      student_code: studentCode,
      full_name: fullName,
      nickname,
      pin_hash: pinHash,
    })
    .select("id, student_code, full_name, nickname, exp_points, last_login_at, created_at")
    .single();

  if (error) {
    const message =
      error.code === "23505"
        ? `รหัสนักเรียน ${studentCode} มีอยู่ในห้องเรียนนี้แล้ว`
        : error.message;
    return NextResponse.json({ error: message }, { status: 400 });
  }

  return NextResponse.json(
    { student: { ...data, has_active_session: false } },
    { status: 201, headers: NO_CACHE }
  );
}

export async function DELETE(request: NextRequest) {
  await connection();
  const auth = await requireAdminApi();
  if ("errorResponse" in auth) return auth.errorResponse;

  const id = request.nextUrl.searchParams.get("id")?.trim();
  if (!id) {
    return NextResponse.json(
      { error: "กรุณาระบุรหัสนักเรียนที่ต้องการลบ" },
      { status: 400 }
    );
  }

  const { error } = await auth.db.from("students").delete().eq("id", id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ ok: true }, { status: 200, headers: NO_CACHE });
}
