import { NextResponse, type NextRequest, connection } from "next/server";
import { requireAdminApi } from "@/lib/auth/admin";
import { parseCheckpoints, parseExtraVideos } from "@/lib/curriculum";
import { parseContentByLevel } from "@/lib/difficulty";

const NO_CACHE = { "Cache-Control": "no-store, max-age=0" };

function cleanNullableUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export async function GET(request: NextRequest) {
  await connection();
  const auth = await requireAdminApi();
  if ("errorResponse" in auth) return auth.errorResponse;

  const subjectId = request.nextUrl.searchParams.get("subject_id")?.trim();
  if (!subjectId) {
    return NextResponse.json({ lessons: [] }, { status: 200, headers: NO_CACHE });
  }

  const { data, error } = await auth.db
    .from("lessons")
    .select(
      `
      id,
      subject_id,
      indicator_id,
      chapter_no,
      title,
      youtube_url,
      extra_videos_json,
      checkpoints_json,
      content_by_level_json,
      desmos_url,
      drive_pdf_url,
      notebooklm_audio_url,
      gem_tutor_url,
      is_published,
      created_at,
      updated_at
    `
    )
    .eq("subject_id", subjectId)
    .order("chapter_no", { ascending: true })
    .order("created_at", { ascending: true });

  if (error) {
    return NextResponse.json(
      { error: `ไม่สามารถดึงบทเรียนได้: ${error.message}` },
      { status: 500, headers: NO_CACHE }
    );
  }

  return NextResponse.json(
    { lessons: data ?? [] },
    { status: 200, headers: NO_CACHE }
  );
}

interface LessonBody {
  id?: unknown;
  subject_id?: unknown;
  indicator_id?: unknown;
  chapter_no?: unknown;
  title?: unknown;
  youtube_url?: unknown;
  extra_videos_json?: unknown;
  checkpoints_json?: unknown;
  content_by_level_json?: unknown;
  desmos_url?: unknown;
  drive_pdf_url?: unknown;
  notebooklm_audio_url?: unknown;
  gem_tutor_url?: unknown;
  is_published?: unknown;
}

function buildLessonPayload(body: LessonBody) {
  const subjectId =
    typeof body.subject_id === "string" ? body.subject_id.trim() : "";
  const indicatorId =
    typeof body.indicator_id === "string" && body.indicator_id.trim()
      ? body.indicator_id.trim()
      : null;
  const chapterNo = Number(body.chapter_no);
  const title = typeof body.title === "string" ? body.title.trim() : "";

  if (!subjectId || !title || !Number.isInteger(chapterNo) || chapterNo < 1) {
    return {
      error: "กรุณาระบุรายวิชา เลขบทเรียน (ตั้งแต่ 1) และชื่อบทเรียนให้ครบถ้วน",
    };
  }

  return {
    payload: {
      subject_id: subjectId,
      indicator_id: indicatorId,
      chapter_no: chapterNo,
      title,
      youtube_url: cleanNullableUrl(body.youtube_url),
      extra_videos_json: parseExtraVideos(body.extra_videos_json),
      checkpoints_json: parseCheckpoints(body.checkpoints_json),
      content_by_level_json: parseContentByLevel(body.content_by_level_json),
      desmos_url: cleanNullableUrl(body.desmos_url),
      drive_pdf_url: cleanNullableUrl(body.drive_pdf_url),
      notebooklm_audio_url: cleanNullableUrl(body.notebooklm_audio_url),
      gem_tutor_url: cleanNullableUrl(body.gem_tutor_url),
      is_published:
        typeof body.is_published === "boolean" ? body.is_published : true,
    },
  };
}

export async function POST(request: NextRequest) {
  await connection();
  const auth = await requireAdminApi();
  if ("errorResponse" in auth) return auth.errorResponse;

  let body: LessonBody;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "ข้อมูลไม่ถูกต้อง" }, { status: 400 });
  }

  const parsed = buildLessonPayload(body);
  if ("error" in parsed) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  const { data, error } = await auth.db
    .from("lessons")
    .insert(parsed.payload)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ lesson: data }, { status: 201, headers: NO_CACHE });
}

export async function PATCH(request: NextRequest) {
  await connection();
  const auth = await requireAdminApi();
  if ("errorResponse" in auth) return auth.errorResponse;

  let body: LessonBody;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "ข้อมูลไม่ถูกต้อง" }, { status: 400 });
  }

  const id = typeof body.id === "string" ? body.id.trim() : "";
  if (!id) {
    return NextResponse.json(
      { error: "กรุณาระบุรหัสบทเรียนที่ต้องการแก้ไข" },
      { status: 400 }
    );
  }

  const parsed = buildLessonPayload(body);
  if ("error" in parsed) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  const { data, error } = await auth.db
    .from("lessons")
    .update(parsed.payload)
    .eq("id", id)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ lesson: data }, { status: 200, headers: NO_CACHE });
}

export async function DELETE(request: NextRequest) {
  await connection();
  const auth = await requireAdminApi();
  if ("errorResponse" in auth) return auth.errorResponse;

  const id = request.nextUrl.searchParams.get("id")?.trim();
  if (!id) {
    return NextResponse.json(
      { error: "กรุณาระบุรหัสบทเรียนที่ต้องการลบ" },
      { status: 400 }
    );
  }

  const { error } = await auth.db.from("lessons").delete().eq("id", id);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ ok: true }, { status: 200, headers: NO_CACHE });
}
