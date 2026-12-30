import { NextResponse, type NextRequest, connection } from "next/server";
import { requireAdminApi } from "@/lib/auth/admin";

const NO_CACHE = { "Cache-Control": "no-store, max-age=0" };

export async function GET() {
  await connection();
  const auth = await requireAdminApi();
  if ("errorResponse" in auth) return auth.errorResponse;

  const { data, error } = await auth.db
    .from("system_settings")
    .select("key, value")
    .eq("key", "cross_grade_library_enabled")
    .maybeSingle<{ key: string; value: unknown }>();

  if (error) {
    return NextResponse.json(
      { error: `ไม่สามารถอ่านการตั้งค่าระบบได้: ${error.message}` },
      { status: 500, headers: NO_CACHE }
    );
  }

  const enabled =
    data?.value === undefined
      ? true
      : typeof data.value === "boolean"
        ? data.value
        : String(data.value).toLowerCase() !== "false";

  return NextResponse.json(
    { cross_grade_library_enabled: enabled },
    { status: 200, headers: NO_CACHE }
  );
}

export async function PATCH(request: NextRequest) {
  await connection();
  const auth = await requireAdminApi();
  if ("errorResponse" in auth) return auth.errorResponse;

  let body: { cross_grade_library_enabled?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "ข้อมูลไม่ถูกต้อง" }, { status: 400 });
  }

  if (typeof body.cross_grade_library_enabled !== "boolean") {
    return NextResponse.json(
      { error: "ค่า cross_grade_library_enabled ต้องเป็น true หรือ false" },
      { status: 400 }
    );
  }

  const enabled = body.cross_grade_library_enabled;

  const { error } = await auth.db.from("system_settings").upsert(
    {
      key: "cross_grade_library_enabled",
      value: enabled,
      description: "เปิด-ปิดแท็บคลังทบทวนข้ามระดับชั้น ม.1-ม.6",
    },
    { onConflict: "key" }
  );

  if (error) {
    return NextResponse.json(
      { error: `บันทึกการตั้งค่าไม่สำเร็จ: ${error.message}` },
      { status: 500, headers: NO_CACHE }
    );
  }

  return NextResponse.json(
    { ok: true, cross_grade_library_enabled: enabled },
    { status: 200, headers: NO_CACHE }
  );
}
