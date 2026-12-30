import { NextResponse, type NextRequest, connection } from "next/server";
import { requireAdminApi } from "@/lib/auth/admin";
import { hashPin } from "@/lib/auth/student";

const NO_CACHE = { "Cache-Control": "no-store, max-age=0" };

interface ImportStudentInput {
  student_code?: unknown;
  full_name?: unknown;
  nickname?: unknown;
}

export async function POST(request: NextRequest) {
  await connection();
  const auth = await requireAdminApi();
  if ("errorResponse" in auth) return auth.errorResponse;

  let body: {
    classroom_id?: unknown;
    default_pin?: unknown;
    students?: unknown;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "ข้อมูลไม่ถูกต้อง" }, { status: 400 });
  }

  const classroomId =
    typeof body.classroom_id === "string" ? body.classroom_id.trim() : "";
  const defaultPin =
    typeof body.default_pin === "string" ? body.default_pin.trim() : "1234";
  const rawList = Array.isArray(body.students)
    ? (body.students as ImportStudentInput[])
    : [];

  if (!classroomId) {
    return NextResponse.json(
      { error: "กรุณาเลือกห้องเรียนปลายทางก่อนนำเข้าข้อมูล" },
      { status: 400 }
    );
  }

  if (defaultPin.length < 4 || defaultPin.length > 12) {
    return NextResponse.json(
      { error: "PIN เริ่มต้นต้องมีความยาว 4–12 ตัวอักษร" },
      { status: 400 }
    );
  }

  if (rawList.length === 0) {
    return NextResponse.json(
      { error: "ไม่พบรายชื่อนักเรียนในไฟล์ที่นำเข้า" },
      { status: 400 }
    );
  }

  if (rawList.length > 500) {
    return NextResponse.json(
      { error: "นำเข้าได้สูงสุด 500 รายชื่อต่อครั้ง" },
      { status: 400 }
    );
  }

  // ทำความสะอาดข้อมูลและตัดรหัสนักเรียนซ้ำภายในไฟล์เดียวกัน
  const deduped = new Map<
    string,
    { student_code: string; full_name: string; nickname: string | null }
  >();

  for (const item of rawList) {
    const code =
      typeof item.student_code === "string" || typeof item.student_code === "number"
        ? String(item.student_code).trim()
        : "";
    const fullName =
      typeof item.full_name === "string" ? item.full_name.trim() : "";
    const nickname =
      typeof item.nickname === "string" && item.nickname.trim()
        ? item.nickname.trim()
        : null;

    if (!code || !fullName) continue;
    deduped.set(code, { student_code: code, full_name: fullName, nickname });
  }

  if (deduped.size === 0) {
    return NextResponse.json(
      {
        error:
          "ไม่พบแถวข้อมูลที่สมบูรณ์ (ต้องมีทั้งคอลัมน์ รหัสนักเรียน และ ชื่อ-นามสกุล)",
      },
      { status: 400 }
    );
  }

  // Hash PIN เริ่มต้นครั้งเดียวสำหรับทั้งชุด (รวดเร็วแม้มี 40–100 คน)
  const pinHash = await hashPin(defaultPin);

  const records = Array.from(deduped.values()).map((student) => ({
    classroom_id: classroomId,
    student_code: student.student_code,
    full_name: student.full_name,
    nickname: student.nickname,
    pin_hash: pinHash,
  }));

  const { data, error } = await auth.db
    .from("students")
    .upsert(records, {
      onConflict: "classroom_id,student_code",
    })
    .select("id");

  if (error) {
    return NextResponse.json(
      { error: `นำเข้าข้อมูลนักเรียนไม่สำเร็จ: ${error.message}` },
      { status: 500, headers: NO_CACHE }
    );
  }

  return NextResponse.json(
    {
      ok: true,
      importedCount: data?.length ?? records.length,
    },
    { status: 200, headers: NO_CACHE }
  );
}
