import { NextResponse, type NextRequest, connection } from "next/server";
import { requireAdminApi } from "@/lib/auth/admin";

const NO_CACHE = { "Cache-Control": "no-store, max-age=0" };

export async function GET(request: NextRequest) {
  await connection();
  const auth = await requireAdminApi();
  if ("errorResponse" in auth) return auth.errorResponse;

  const subjectId = request.nextUrl.searchParams.get("subject_id")?.trim();
  if (!subjectId) {
    return NextResponse.json(
      { indicators: [] },
      { status: 200, headers: NO_CACHE }
    );
  }

  const { data, error } = await auth.db
    .from("obec_indicators")
    .select("id, subject_id, indicator_code, description, created_at")
    .eq("subject_id", subjectId)
    .order("indicator_code", { ascending: true });

  if (error) {
    return NextResponse.json(
      { error: `ไม่สามารถดึงตัวชี้วัดได้: ${error.message}` },
      { status: 500, headers: NO_CACHE }
    );
  }

  return NextResponse.json(
    { indicators: data ?? [] },
    { status: 200, headers: NO_CACHE }
  );
}

export async function POST(request: NextRequest) {
  await connection();
  const auth = await requireAdminApi();
  if ("errorResponse" in auth) return auth.errorResponse;

  let body: {
    subject_id?: unknown;
    indicator_code?: unknown;
    description?: unknown;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "ข้อมูลไม่ถูกต้อง" }, { status: 400 });
  }

  const subjectId =
    typeof body.subject_id === "string" ? body.subject_id.trim() : "";
  const indicatorCode =
    typeof body.indicator_code === "string" ? body.indicator_code.trim() : "";
  const description =
    typeof body.description === "string" ? body.description.trim() : "";

  if (!subjectId || !indicatorCode) {
    return NextResponse.json(
      { error: "กรุณาเลือกรายวิชาและระบุรหัสตัวชี้วัด สพฐ. (เช่น ค 1.2 ม.2/2)" },
      { status: 400 }
    );
  }

  const { data, error } = await auth.db
    .from("obec_indicators")
    .insert({
      subject_id: subjectId,
      indicator_code: indicatorCode,
      description,
    })
    .select("id, subject_id, indicator_code, description, created_at")
    .single();

  if (error) {
    const message =
      error.code === "23505"
        ? `มีรหัสตัวชี้วัด "${indicatorCode}" ในรายวิชานี้แล้ว`
        : error.message;
    return NextResponse.json({ error: message }, { status: 400 });
  }

  return NextResponse.json(
    { indicator: data },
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
      { error: "กรุณาระบุรหัสตัวชี้วัดที่ต้องการลบ" },
      { status: 400 }
    );
  }

  const { error } = await auth.db
    .from("obec_indicators")
    .delete()
    .eq("id", id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ ok: true }, { status: 200, headers: NO_CACHE });
}
