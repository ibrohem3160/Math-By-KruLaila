import { NextResponse, type NextRequest, connection } from "next/server";
import { requireAdminApi } from "@/lib/auth/admin";

const NO_CACHE = { "Cache-Control": "no-store, max-age=0" };

export async function GET(request: NextRequest) {
  await connection();
  const auth = await requireAdminApi();
  if ("errorResponse" in auth) return auth.errorResponse;

  const gradeParam = request.nextUrl.searchParams.get("grade_level");

  let query = auth.db
    .from("subjects")
    .select("id, grade_level, subject_type, code, name, created_at")
    .order("grade_level", { ascending: true })
    .order("subject_type", { ascending: true })
    .order("code", { ascending: true });

  if (gradeParam) {
    const grade = Number(gradeParam);
    if (Number.isInteger(grade) && grade >= 1 && grade <= 6) {
      query = query.eq("grade_level", grade);
    }
  }

  const { data, error } = await query;
  if (error) {
    return NextResponse.json(
      { error: `ไม่สามารถดึงรายวิชาได้: ${error.message}` },
      { status: 500, headers: NO_CACHE }
    );
  }

  return NextResponse.json(
    { subjects: data ?? [] },
    { status: 200, headers: NO_CACHE }
  );
}

export async function POST(request: NextRequest) {
  await connection();
  const auth = await requireAdminApi();
  if ("errorResponse" in auth) return auth.errorResponse;

  let body: {
    grade_level?: unknown;
    subject_type?: unknown;
    code?: unknown;
    name?: unknown;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "ข้อมูลไม่ถูกต้อง" }, { status: 400 });
  }

  const gradeLevel = Number(body.grade_level);
  const subjectType =
    body.subject_type === "additional" ? "additional" : "basic";
  const code = typeof body.code === "string" ? body.code.trim() : "";
  const name = typeof body.name === "string" ? body.name.trim() : "";

  if (!Number.isInteger(gradeLevel) || gradeLevel < 1 || gradeLevel > 6) {
    return NextResponse.json(
      { error: "ระดับชั้นต้องอยู่ระหว่าง ม.1 ถึง ม.6" },
      { status: 400 }
    );
  }

  if (!code || !name) {
    return NextResponse.json(
      { error: "กรุณากรอกรหัสวิชาและชื่อรายวิชาให้ครบถ้วน" },
      { status: 400 }
    );
  }

  const { data, error } = await auth.db
    .from("subjects")
    .insert({
      grade_level: gradeLevel,
      subject_type: subjectType,
      code,
      name,
    })
    .select("id, grade_level, subject_type, code, name, created_at")
    .single();

  if (error) {
    const message =
      error.code === "23505"
        ? `มีรหัสวิชา ${code} ในระดับชั้น ม.${gradeLevel} อยู่แล้ว`
        : error.message;
    return NextResponse.json({ error: message }, { status: 400 });
  }

  return NextResponse.json({ subject: data }, { status: 201, headers: NO_CACHE });
}

export async function PATCH(request: NextRequest) {
  await connection();
  const auth = await requireAdminApi();
  if ("errorResponse" in auth) return auth.errorResponse;

  let body: {
    id?: unknown;
    grade_level?: unknown;
    subject_type?: unknown;
    code?: unknown;
    name?: unknown;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "ข้อมูลไม่ถูกต้อง" }, { status: 400 });
  }

  const id = typeof body.id === "string" ? body.id.trim() : "";
  const gradeLevel = Number(body.grade_level);
  const subjectType =
    body.subject_type === "additional" ? "additional" : "basic";
  const code = typeof body.code === "string" ? body.code.trim() : "";
  const name = typeof body.name === "string" ? body.name.trim() : "";

  if (!id || !code || !name || !Number.isInteger(gradeLevel) || gradeLevel < 1 || gradeLevel > 6) {
    return NextResponse.json(
      { error: "ข้อมูลรายวิชาไม่ครบถ้วนหรือไม่ถูกต้อง" },
      { status: 400 }
    );
  }

  const { data, error } = await auth.db
    .from("subjects")
    .update({
      grade_level: gradeLevel,
      subject_type: subjectType,
      code,
      name,
    })
    .eq("id", id)
    .select("id, grade_level, subject_type, code, name, created_at")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ subject: data }, { status: 200, headers: NO_CACHE });
}

export async function DELETE(request: NextRequest) {
  await connection();
  const auth = await requireAdminApi();
  if ("errorResponse" in auth) return auth.errorResponse;

  const id = request.nextUrl.searchParams.get("id")?.trim();
  if (!id) {
    return NextResponse.json(
      { error: "กรุณาระบุรหัสรายวิชาที่ต้องการลบ" },
      { status: 400 }
    );
  }

  const { error } = await auth.db.from("subjects").delete().eq("id", id);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ ok: true }, { status: 200, headers: NO_CACHE });
}
