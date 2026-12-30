import { NextResponse, type NextRequest, connection } from "next/server";
import { requireAdminApi } from "@/lib/auth/admin";

const NO_CACHE = { "Cache-Control": "no-store, max-age=0" };

interface ClassroomWithCount {
  id: string;
  term_id: string;
  grade_level: number;
  room_number: string;
  created_at: string;
  students: Array<{ count: number }> | null;
}

export async function GET(request: NextRequest) {
  await connection();
  const auth = await requireAdminApi();
  if ("errorResponse" in auth) return auth.errorResponse;

  const termId = request.nextUrl.searchParams.get("term_id")?.trim();

  let query = auth.db
    .from("classrooms")
    .select("id, term_id, grade_level, room_number, created_at, students(count)")
    .order("grade_level", { ascending: true })
    .order("room_number", { ascending: true });

  if (termId) {
    query = query.eq("term_id", termId);
  }

  const { data, error } = await query.returns<ClassroomWithCount[]>();

  if (error) {
    return NextResponse.json(
      { error: `ไม่สามารถดึงข้อมูลห้องเรียนได้: ${error.message}` },
      { status: 500, headers: NO_CACHE }
    );
  }

  const classrooms = (data ?? []).map((room) => ({
    id: room.id,
    term_id: room.term_id,
    grade_level: room.grade_level,
    room_number: room.room_number,
    created_at: room.created_at,
    student_count: room.students?.[0]?.count ?? 0,
  }));

  return NextResponse.json({ classrooms }, { status: 200, headers: NO_CACHE });
}

export async function POST(request: NextRequest) {
  await connection();
  const auth = await requireAdminApi();
  if ("errorResponse" in auth) return auth.errorResponse;

  let body: {
    term_id?: unknown;
    grade_level?: unknown;
    room_number?: unknown;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "ข้อมูลไม่ถูกต้อง" }, { status: 400 });
  }

  const termId = typeof body.term_id === "string" ? body.term_id.trim() : "";
  const gradeLevel = Number(body.grade_level);
  const roomNumber =
    typeof body.room_number === "string" ? body.room_number.trim() : "";

  if (!termId) {
    return NextResponse.json(
      { error: "กรุณาเลือกปีการศึกษา/ภาคเรียนก่อนสร้างห้องเรียน" },
      { status: 400 }
    );
  }

  if (!Number.isInteger(gradeLevel) || gradeLevel < 1 || gradeLevel > 6) {
    return NextResponse.json(
      { error: "ระดับชั้นต้องอยู่ระหว่าง ม.1 ถึง ม.6" },
      { status: 400 }
    );
  }

  if (!roomNumber) {
    return NextResponse.json(
      { error: "กรุณาระบุเลขห้องเรียน (เช่น 1, 2, 3)" },
      { status: 400 }
    );
  }

  const { data, error } = await auth.db
    .from("classrooms")
    .insert({
      term_id: termId,
      grade_level: gradeLevel,
      room_number: roomNumber,
    })
    .select("id, term_id, grade_level, room_number, created_at")
    .single();

  if (error) {
    const message =
      error.code === "23505"
        ? `มีห้อง ม.${gradeLevel}/${roomNumber} ในภาคเรียนนี้แล้ว`
        : error.message;
    return NextResponse.json({ error: message }, { status: 400 });
  }

  return NextResponse.json(
    { classroom: { ...data, student_count: 0 } },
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
      { error: "กรุณาระบุรหัสห้องเรียนที่ต้องการลบ" },
      { status: 400 }
    );
  }

  const { error } = await auth.db.from("classrooms").delete().eq("id", id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ ok: true }, { status: 200, headers: NO_CACHE });
}
