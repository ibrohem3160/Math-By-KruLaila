import { NextResponse, type NextRequest, connection } from "next/server";
import { requireAdminApi } from "@/lib/auth/admin";

const NO_CACHE = { "Cache-Control": "no-store, max-age=0" };

export async function GET() {
  await connection();
  const auth = await requireAdminApi();
  if ("errorResponse" in auth) return auth.errorResponse;

  const { data, error } = await auth.db
    .from("academic_terms")
    .select("id, year, semester, is_active, created_at")
    .order("year", { ascending: false })
    .order("semester", { ascending: false });

  if (error) {
    return NextResponse.json(
      { error: `ไม่สามารถดึงข้อมูลปีการศึกษาได้: ${error.message}` },
      { status: 500, headers: NO_CACHE }
    );
  }

  return NextResponse.json({ terms: data ?? [] }, { status: 200, headers: NO_CACHE });
}

export async function POST(request: NextRequest) {
  await connection();
  const auth = await requireAdminApi();
  if ("errorResponse" in auth) return auth.errorResponse;

  let body: { year?: unknown; semester?: unknown; is_active?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "ข้อมูลไม่ถูกต้อง" }, { status: 400 });
  }

  const year = Number(body.year);
  const semester = Number(body.semester);
  const isActive = Boolean(body.is_active);

  if (!Number.isInteger(year) || year < 2500 || year > 2700) {
    return NextResponse.json(
      { error: "กรุณาระบุปีการศึกษา พ.ศ. ให้ถูกต้อง (เช่น 2569)" },
      { status: 400 }
    );
  }

  if (![1, 2, 3].includes(semester)) {
    return NextResponse.json(
      { error: "ภาคเรียนต้องเป็น 1, 2 หรือ 3" },
      { status: 400 }
    );
  }

  if (isActive) {
    await auth.db
      .from("academic_terms")
      .update({ is_active: false })
      .eq("is_active", true);
  }

  const { data, error } = await auth.db
    .from("academic_terms")
    .insert({
      year,
      semester,
      is_active: isActive,
    })
    .select("id, year, semester, is_active, created_at")
    .single();

  if (error) {
    const message =
      error.code === "23505"
        ? `มีปีการศึกษา ${semester}/${year} อยู่ในระบบแล้ว`
        : error.message;
    return NextResponse.json({ error: message }, { status: 400 });
  }

  return NextResponse.json({ term: data }, { status: 201, headers: NO_CACHE });
}

export async function PATCH(request: NextRequest) {
  await connection();
  const auth = await requireAdminApi();
  if ("errorResponse" in auth) return auth.errorResponse;

  let body: { id?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "ข้อมูลไม่ถูกต้อง" }, { status: 400 });
  }

  const id = typeof body.id === "string" ? body.id.trim() : "";
  if (!id) {
    return NextResponse.json(
      { error: "กรุณาระบุรหัสภาคเรียนที่ต้องการเปิดใช้งาน" },
      { status: 400 }
    );
  }

  // ปิดภาคเรียนอื่นที่ active อยู่ก่อน เพื่อให้สอดคล้องกับ unique partial index
  const { error: resetError } = await auth.db
    .from("academic_terms")
    .update({ is_active: false })
    .eq("is_active", true);

  if (resetError) {
    return NextResponse.json({ error: resetError.message }, { status: 500 });
  }

  const { data, error } = await auth.db
    .from("academic_terms")
    .update({ is_active: true })
    .eq("id", id)
    .select("id, year, semester, is_active, created_at")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ term: data }, { status: 200, headers: NO_CACHE });
}
