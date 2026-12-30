import { NextResponse, type NextRequest, connection } from "next/server";
import {
  createServiceRoleClient,
  hasServiceRoleKey,
} from "@/lib/supabase/admin";
import {
  generateSessionToken,
  setStudentSessionCookie,
  verifyPin,
} from "@/lib/auth/student";

interface StudentLookupRow {
  id: string;
  student_code: string;
  full_name: string;
  pin_hash: string;
  nickname: string | null;
  classroom_id: string;
  classrooms:
    | {
        id: string;
        grade_level: number;
        room_number: string;
        academic_terms:
          | {
              id: string;
              year: number;
              semester: number;
              is_active: boolean;
            }
          | Array<{
              id: string;
              year: number;
              semester: number;
              is_active: boolean;
            }>
          | null;
      }
    | Array<{
        id: string;
        grade_level: number;
        room_number: string;
        academic_terms:
          | {
              id: string;
              year: number;
              semester: number;
              is_active: boolean;
            }
          | Array<{
              id: string;
              year: number;
              semester: number;
              is_active: boolean;
            }>
          | null;
      }>
    | null;
}

function pickBestStudentRecord(rows: StudentLookupRow[]): StudentLookupRow {
  const getTerm = (row: StudentLookupRow) => {
    const classroom = Array.isArray(row.classrooms)
      ? row.classrooms[0]
      : row.classrooms;
    if (!classroom) return null;
    return Array.isArray(classroom.academic_terms)
      ? classroom.academic_terms[0] ?? null
      : classroom.academic_terms;
  };

  // ให้ความสำคัญกับภาคเรียนที่ active ก่อน ถ้าไม่มีให้เลือกปี/เทอมล่าสุด
  const sorted = [...rows].sort((a, b) => {
    const termA = getTerm(a);
    const termB = getTerm(b);
    const activeDiff = Number(Boolean(termB?.is_active)) - Number(Boolean(termA?.is_active));
    if (activeDiff !== 0) return activeDiff;
    const yearDiff = (termB?.year ?? 0) - (termA?.year ?? 0);
    if (yearDiff !== 0) return yearDiff;
    return (termB?.semester ?? 0) - (termA?.semester ?? 0);
  });

  return sorted[0];
}

export async function POST(request: NextRequest) {
  await connection();

  if (!hasServiceRoleKey()) {
    return NextResponse.json(
      {
        error:
          "ระบบยังไม่ได้ตั้งค่า SUPABASE_SERVICE_ROLE_KEY บนเซิร์ฟเวอร์ กรุณาแจ้งคุณครูผู้ดูแลระบบ",
      },
      { status: 503 }
    );
  }

  let body: { student_code?: unknown; pin?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "รูปแบบข้อมูลไม่ถูกต้อง" },
      { status: 400 }
    );
  }

  const studentCode =
    typeof body.student_code === "string" ? body.student_code.trim() : "";
  const pin = typeof body.pin === "string" ? body.pin.trim() : "";

  if (!studentCode || !pin) {
    return NextResponse.json(
      { error: "กรุณากรอกรหัสนักเรียนและรหัส PIN ให้ครบถ้วน" },
      { status: 400 }
    );
  }

  const supabase = createServiceRoleClient();
  const { data: candidates, error: lookupError } = await supabase
    .from("students")
    .select(
      `
      id,
      student_code,
      full_name,
      pin_hash,
      nickname,
      classroom_id,
      classrooms (
        id,
        grade_level,
        room_number,
        academic_terms (
          id,
          year,
          semester,
          is_active
        )
      )
    `
    )
    .eq("student_code", studentCode)
    .returns<StudentLookupRow[]>();

  if (lookupError) {
    return NextResponse.json(
      { error: "ไม่สามารถตรวจสอบข้อมูลนักเรียนได้ในขณะนี้" },
      { status: 500 }
    );
  }

  if (!candidates || candidates.length === 0) {
    return NextResponse.json(
      { error: "รหัสนักเรียนหรือรหัส PIN ไม่ถูกต้อง" },
      { status: 401 }
    );
  }

  const student = pickBestStudentRecord(candidates);
  const isValidPin = await verifyPin(pin, student.pin_hash);

  if (!isValidPin) {
    return NextResponse.json(
      { error: "รหัสนักเรียนหรือรหัส PIN ไม่ถูกต้อง" },
      { status: 401 }
    );
  }

  // สร้าง active_session_token ใหม่ทุกครั้งที่ล็อกอิน -> ดีดเครื่องเก่าออกทันที (Single Active Session)
  const newToken = generateSessionToken();
  const nowIso = new Date().toISOString();

  const { error: updateError } = await supabase
    .from("students")
    .update({
      active_session_token: newToken,
      last_login_at: nowIso,
    })
    .eq("id", student.id);

  if (updateError) {
    return NextResponse.json(
      { error: "ไม่สามารถสร้างเซสชันเข้าสู่ระบบได้ กรุณาลองใหม่อีกครั้ง" },
      { status: 500 }
    );
  }

  const response = NextResponse.json(
    {
      ok: true,
      student: {
        id: student.id,
        student_code: student.student_code,
        full_name: student.full_name,
        nickname: student.nickname,
      },
    },
    {
      status: 200,
      headers: { "Cache-Control": "no-store, max-age=0" },
    }
  );

  setStudentSessionCookie(response, student.id, newToken);
  return response;
}
