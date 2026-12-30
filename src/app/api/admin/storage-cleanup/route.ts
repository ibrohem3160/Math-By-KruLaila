import { NextResponse, type NextRequest, connection } from "next/server";
import { requireAdminApi } from "@/lib/auth/admin";

const NO_CACHE = { "Cache-Control": "no-store, max-age=0" };
const BUCKET_NAME = "student-work";
const FREE_TIER_QUOTA_BYTES = 1024 * 1024 * 1024; // 1 GB

interface StorageFileItem {
  path: string;
  size: number;
}

type DbClient = Awaited<ReturnType<typeof requireAdminApi>> extends infer R
  ? R extends { db: infer D }
    ? D
    : never
  : never;

async function listBucketFilesRecursive(
  db: DbClient,
  prefix = ""
): Promise<StorageFileItem[]> {
  const results: StorageFileItem[] = [];
  const limit = 100;
  let offset = 0;

  while (true) {
    const { data, error } = await db.storage
      .from(BUCKET_NAME)
      .list(prefix, { limit, offset });

    if (error || !data || data.length === 0) break;

    for (const entry of data) {
      const fullPath = prefix ? `${prefix}/${entry.name}` : entry.name;
      // ใน Supabase Storage รายการที่เป็นโฟลเดอร์จะมี id === null หรือ metadata === null
      if (entry.id === null || !entry.metadata) {
        const nested = await listBucketFilesRecursive(db, fullPath);
        results.push(...nested);
      } else {
        const size = Number(
          (entry.metadata as Record<string, unknown>)?.size ?? 0
        );
        results.push({
          path: fullPath,
          size: Number.isFinite(size) ? size : 0,
        });
      }
    }

    if (data.length < limit) break;
    offset += limit;
  }

  return results;
}

export async function GET() {
  await connection();
  const auth = await requireAdminApi();
  if ("errorResponse" in auth) return auth.errorResponse;

  const [files, termsRes, roomsRes, examsRes, dbPhotoCountRes] =
    await Promise.all([
      listBucketFilesRecursive(auth.db, ""),
      auth.db.from("academic_terms").select("id, year, semester"),
      auth.db.from("classrooms").select("id, term_id, grade_level, room_number"),
      auth.db.from("exams").select("id, title, exam_type"),
      auth.db
        .from("answers")
        .select("id", { count: "exact", head: true })
        .not("photo_storage_path", "is", null),
    ]);

  const termMap = new Map(
    (termsRes.data ?? []).map((t) => [t.id as string, `${t.semester}/${t.year}`])
  );
  const roomMap = new Map(
    (roomsRes.data ?? []).map((r) => [
      r.id as string,
      `ม.${r.grade_level}/${r.room_number}`,
    ])
  );
  const examMap = new Map(
    (examsRes.data ?? []).map((e) => [
      e.id as string,
      (e.title as string) || (e.exam_type === "post" ? "Post-test" : "Pre-test"),
    ])
  );

  // จัดกลุ่มตาม term_id / classroom_id / exam_id
  const groupMap = new Map<
    string,
    {
      prefix: string;
      term_id: string;
      term_label: string;
      classroom_id: string;
      classroom_label: string;
      exam_id: string;
      exam_title: string;
      file_count: number;
      total_bytes: number;
    }
  >();

  let totalBytes = 0;
  for (const file of files) {
    totalBytes += file.size;
    const parts = file.path.split("/");
    const termId = parts[0] ?? "other";
    const classroomId = parts[1] ?? "other";
    const examId = parts[2] ?? "other";
    const prefix =
      parts.length >= 4 ? `${termId}/${classroomId}/${examId}` : termId;

    const existing = groupMap.get(prefix);
    if (existing) {
      existing.file_count += 1;
      existing.total_bytes += file.size;
    } else {
      groupMap.set(prefix, {
        prefix,
        term_id: termId,
        term_label: termMap.get(termId) ?? termId,
        classroom_id: classroomId,
        classroom_label: roomMap.get(classroomId) ?? classroomId,
        exam_id: examId,
        exam_title: examMap.get(examId) ?? examId,
        file_count: 1,
        total_bytes: file.size,
      });
    }
  }

  const groups = Array.from(groupMap.values()).sort((a, b) =>
    a.prefix.localeCompare(b.prefix)
  );

  return NextResponse.json(
    {
      bucket: BUCKET_NAME,
      quota_bytes: FREE_TIER_QUOTA_BYTES,
      used_bytes: totalBytes,
      total_files: files.length,
      db_linked_photos: dbPhotoCountRes.count ?? 0,
      groups,
    },
    { status: 200, headers: NO_CACHE }
  );
}

export async function POST(request: NextRequest) {
  await connection();
  const auth = await requireAdminApi();
  if ("errorResponse" in auth) return auth.errorResponse;

  let body: { prefix?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "ข้อมูลไม่ถูกต้อง" }, { status: 400 });
  }

  const prefix = typeof body.prefix === "string" ? body.prefix.trim() : "";
  if (
    !prefix ||
    prefix.startsWith("/") ||
    prefix.includes("..") ||
    prefix.includes("\\") ||
    !/^[a-zA-Z0-9_\-/]+$/.test(prefix)
  ) {
    return NextResponse.json(
      { error: "รูปแบบโฟลเดอร์ (prefix) ไม่ถูกต้องหรือไม่ปลอดภัย" },
      { status: 400, headers: NO_CACHE }
    );
  }

  const filesToDelete = await listBucketFilesRecursive(auth.db, prefix);
  if (filesToDelete.length === 0) {
    return NextResponse.json(
      { ok: true, deleted_files: 0, freed_bytes: 0 },
      { status: 200, headers: NO_CACHE }
    );
  }

  const paths = filesToDelete.map((f) => f.path);
  const freedBytes = filesToDelete.reduce((sum, f) => sum + f.size, 0);

  // ลบไฟล์ทีละชุด (batch 100 ไฟล์ตามข้อจำกัด Supabase Storage)
  for (let i = 0; i < paths.length; i += 100) {
    const batch = paths.slice(i, i + 100);
    const { error: removeError } = await auth.db.storage
      .from(BUCKET_NAME)
      .remove(batch);
    if (removeError) {
      return NextResponse.json(
        { error: `ลบไฟล์ไม่สำเร็จ: ${removeError.message}` },
        { status: 500, headers: NO_CACHE }
      );
    }
  }

  // ล้างเฉพาะคอลัมน์ photo_storage_path เพื่อให้ไม่ชี้ไปยังไฟล์ที่ถูกลบ
  // โดยยังคง final_score, ai_draft_score, ai_draft_feedback และคะแนนรวมใน exam_attempts ไว้ครบ 100%
  for (let i = 0; i < paths.length; i += 100) {
    const batch = paths.slice(i, i + 100);
    await auth.db
      .from("answers")
      .update({ photo_storage_path: null })
      .in("photo_storage_path", batch);
  }

  return NextResponse.json(
    {
      ok: true,
      deleted_files: paths.length,
      freed_bytes: freedBytes,
    },
    { status: 200, headers: NO_CACHE }
  );
}
