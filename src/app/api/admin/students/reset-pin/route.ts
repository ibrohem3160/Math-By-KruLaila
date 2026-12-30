import { NextResponse, type NextRequest, connection } from "next/server";
import { requireAdminApi } from "@/lib/auth/admin";
import { hashPin } from "@/lib/auth/student";

const NO_CACHE = { "Cache-Control": "no-store, max-age=0" };

export async function POST(request: NextRequest) {
  await connection();
  const auth = await requireAdminApi();
  if ("errorResponse" in auth) return auth.errorResponse;

  let body: {
    student_id?: unknown;
    classroom_id?: unknown;
    new_pin?: unknown;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "ข้อมูลไม่ถูกต้อง" }, { status: 400 });
  }

  const studentId =
    typeof body.student_id === "string" ? body.student_id.trim() : "";
  const classroomId =
    typeof body.classroom_id === "string" ? body.classroom_id.trim() : "";
  const newPin =
    typeof body.new_pin === "string" ? body.new_pin.trim() : "1234";

  if (!studentId && !classroomId) {
    return NextResponse.json(
      { error: "กรุณาระบุ student_id หรือ classroom_id ที่ต้องการรีเซ็ต PIN" },
      { status: 400 }
    );
  }

  if (newPin.length < 4 || newPin.length > 12) {
    return NextResponse.json(
      { error: "รหัส PIN ใหม่ต้องมีความยาว 4–12 ตัวอักษร" },
      { status: 400 }
    );
  }

  const pinHash = await hashPin(newPin);

  // รีเซ็ต PIN พร้อมล้าง active_session_token เพื่อบังคับให้ล็อกอินใหม่ด้วย PIN ล่าสุด
  let query = auth.db
    .from("students")
    .update({
      pin_hash: pinHash,
      active_session_token: null,
    });

  if (studentId) {
    query = query.eq("id", studentId);
  } else {
    query = query.eq("classroom_id", classroomId);
  }

  const { data, error } = await query.select("id");

  if (error) {
    return NextResponse.json(
      { error: `รีเซ็ต PIN ไม่สำเร็จ: ${error.message}` },
      { status: 500, headers: NO_CACHE }
    );
  }

  return NextResponse.json(
    {
      ok: true,
      updatedCount: data?.length ?? 0,
    },
    { status: 200, headers: NO_CACHE }
  );
}
