import { NextResponse, type NextRequest, connection } from "next/server";
import { requireAdminApi } from "@/lib/auth/admin";
import { parseLevelMix } from "@/lib/difficulty";

const NO_CACHE = { "Cache-Control": "no-store, max-age=0" };

export async function GET(request: NextRequest) {
  await connection();
  const auth = await requireAdminApi();
  if ("errorResponse" in auth) return auth.errorResponse;

  const lessonId = request.nextUrl.searchParams.get("lesson_id")?.trim();

  let query = auth.db
    .from("exams")
    .select(
      `
      id,
      lesson_id,
      indicator_id,
      exam_type,
      title,
      time_limit_min,
      max_attempts,
      questions_count,
      level_mix_json,
      created_at,
      lessons (
        id,
        chapter_no,
        title,
        subject_id,
        subjects (
          id,
          grade_level,
          subject_type,
          code,
          name
        )
      ),
      obec_indicators (
        id,
        indicator_code,
        description
      )
    `
    )
    .order("created_at", { ascending: false });

  if (lessonId) {
    query = query.eq("lesson_id", lessonId);
  }

  const { data, error } = await query;

  if (error) {
    return NextResponse.json(
      { error: `ไม่สามารถดึงชุดข้อสอบได้: ${error.message}` },
      { status: 500, headers: NO_CACHE }
    );
  }

  return NextResponse.json(
    { exams: data ?? [] },
    { status: 200, headers: NO_CACHE }
  );
}

export async function POST(request: NextRequest) {
  await connection();
  const auth = await requireAdminApi();
  if ("errorResponse" in auth) return auth.errorResponse;

  let body: {
    lesson_id?: unknown;
    indicator_id?: unknown;
    exam_type?: unknown;
    title?: unknown;
    time_limit_min?: unknown;
    max_attempts?: unknown;
    level_mix_json?: unknown;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "ข้อมูลไม่ถูกต้อง" }, { status: 400 });
  }

  const lessonId =
    typeof body.lesson_id === "string" ? body.lesson_id.trim() : "";
  const indicatorId =
    typeof body.indicator_id === "string" && body.indicator_id.trim()
      ? body.indicator_id.trim()
      : null;
  const examType = body.exam_type === "post" ? "post" : "pre";
  const title =
    typeof body.title === "string" && body.title.trim()
      ? body.title.trim()
      : examType === "pre"
        ? "แบบทดสอบก่อนเรียน (Pre-test)"
        : "แบบทดสอบหลังเรียน (Post-test)";
  const timeLimitMin = Math.max(1, Math.min(180, Number(body.time_limit_min) || 30));
  // กติกา SPEC: Post-test สอบซ่อมได้ 1 ครั้ง (รวม 2 รอบ) ส่วน Pre-test ทำ 1 รอบ
  const defaultMaxAttempts = examType === "post" ? 2 : 1;
  const maxAttempts = Math.max(
    1,
    Math.min(2, Number(body.max_attempts) || defaultMaxAttempts)
  );

  if (!lessonId) {
    return NextResponse.json(
      { error: "กรุณาเลือกบทเรียนที่ต้องการผูกกับชุดข้อสอบ" },
      { status: 400 }
    );
  }

  const { data, error } = await auth.db
    .from("exams")
    .insert({
      lesson_id: lessonId,
      indicator_id: indicatorId,
      exam_type: examType,
      title,
      time_limit_min: timeLimitMin,
      max_attempts: maxAttempts,
      questions_count: 0,
      level_mix_json: parseLevelMix(body.level_mix_json),
    })
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ exam: data }, { status: 201, headers: NO_CACHE });
}

export async function PATCH(request: NextRequest) {
  await connection();
  const auth = await requireAdminApi();
  if ("errorResponse" in auth) return auth.errorResponse;

  let body: {
    id?: unknown;
    lesson_id?: unknown;
    indicator_id?: unknown;
    exam_type?: unknown;
    title?: unknown;
    time_limit_min?: unknown;
    max_attempts?: unknown;
    level_mix_json?: unknown;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "ข้อมูลไม่ถูกต้อง" }, { status: 400 });
  }

  const id = typeof body.id === "string" ? body.id.trim() : "";
  if (!id) {
    return NextResponse.json(
      { error: "กรุณาระบุรหัสชุดข้อสอบ" },
      { status: 400 }
    );
  }

  const examType = body.exam_type === "post" ? "post" : "pre";
  const updatePayload: Record<string, unknown> = {
    exam_type: examType,
    time_limit_min: Math.max(1, Math.min(180, Number(body.time_limit_min) || 30)),
    max_attempts: Math.max(
      1,
      Math.min(2, Number(body.max_attempts) || (examType === "post" ? 2 : 1))
    ),
  };

  if (typeof body.lesson_id === "string" && body.lesson_id.trim()) {
    updatePayload.lesson_id = body.lesson_id.trim();
  }
  if (body.indicator_id !== undefined) {
    updatePayload.indicator_id =
      typeof body.indicator_id === "string" && body.indicator_id.trim()
        ? body.indicator_id.trim()
        : null;
  }
  if (typeof body.title === "string" && body.title.trim()) {
    updatePayload.title = body.title.trim();
  }
  if (body.level_mix_json !== undefined) {
    updatePayload.level_mix_json = parseLevelMix(body.level_mix_json);
  }

  const { data, error } = await auth.db
    .from("exams")
    .update(updatePayload)
    .eq("id", id)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ exam: data }, { status: 200, headers: NO_CACHE });
}

export async function DELETE(request: NextRequest) {
  await connection();
  const auth = await requireAdminApi();
  if ("errorResponse" in auth) return auth.errorResponse;

  const id = request.nextUrl.searchParams.get("id")?.trim();
  if (!id) {
    return NextResponse.json(
      { error: "กรุณาระบุรหัสชุดข้อสอบที่ต้องการลบ" },
      { status: 400 }
    );
  }

  const { error } = await auth.db.from("exams").delete().eq("id", id);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ ok: true }, { status: 200, headers: NO_CACHE });
}
