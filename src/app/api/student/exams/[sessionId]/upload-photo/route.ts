import { NextResponse, type NextRequest, connection } from "next/server";
import { getVerifiedStudentSession } from "@/lib/auth/student";
import {
  createServiceRoleClient,
  hasServiceRoleKey,
} from "@/lib/supabase/admin";

const NO_CACHE = { "Cache-Control": "no-store, max-age=0" };
const BUCKET_NAME = "student-work";
const MAX_UPLOAD_BYTES = 300 * 1024; // ฝั่งเบราว์เซอร์บีบอัดให้ ≤ 150 KB แล้ว เผื่อขอบเขตความปลอดภัยที่เซิร์ฟเวอร์
const ALLOWED_MIME = new Set(["image/jpeg", "image/webp", "image/png"]);

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ sessionId: string }> }
) {
  await connection();
  const { sessionId } = await context.params;

  const auth = await getVerifiedStudentSession();
  if (auth.status !== "authenticated") {
    return NextResponse.json(
      { error: "เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่", reason: auth.status },
      { status: 401, headers: NO_CACHE }
    );
  }

  if (!hasServiceRoleKey()) {
    return NextResponse.json(
      { error: "ยังไม่ได้ตั้งค่า SUPABASE_SERVICE_ROLE_KEY บนเซิร์ฟเวอร์" },
      { status: 503, headers: NO_CACHE }
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "ไม่สามารถอ่านข้อมูลไฟล์อัปโหลดได้" },
      { status: 400, headers: NO_CACHE }
    );
  }

  const attemptId = String(formData.get("attempt_id") ?? "").trim();
  const questionId = String(formData.get("question_id") ?? "").trim();
  const file = formData.get("file");

  if (!attemptId || !questionId || !(file instanceof File)) {
    return NextResponse.json(
      { error: "กรุณาแนบไฟล์รูปถ่ายวิธีทำให้ครบถ้วน" },
      { status: 400, headers: NO_CACHE }
    );
  }

  if (!ALLOWED_MIME.has(file.type)) {
    return NextResponse.json(
      { error: "รองรับเฉพาะไฟล์รูปภาพ JPEG, WebP หรือ PNG เท่านั้น" },
      { status: 400, headers: NO_CACHE }
    );
  }

  if (file.size > MAX_UPLOAD_BYTES) {
    return NextResponse.json(
      {
        error: `ไฟล์รูปมีขนาดใหญ่เกินกำหนด (${Math.round(file.size / 1024)} KB) กรุณาบีบอัดให้ไม่เกิน 150 KB`,
      },
      { status: 413, headers: NO_CACHE }
    );
  }

  const db = createServiceRoleClient();

  // ตรวจสอบว่ารอบสอบเป็นของนักเรียนคนนี้และยังเปิดให้ส่งคำตอบ
  const { data: attempt } = await db
    .from("exam_attempts")
    .select("id, status, session_id, student_id")
    .eq("id", attemptId)
    .eq("session_id", sessionId)
    .eq("student_id", auth.student.id)
    .maybeSingle();

  if (!attempt || attempt.status !== "in_progress") {
    return NextResponse.json(
      { error: "รอบการสอบนี้ปิดรับคำตอบแล้ว" },
      { status: 409, headers: NO_CACHE }
    );
  }

  // ดึง term_id, classroom_id, exam_id เพื่อจัดโครงสร้างโฟลเดอร์ term_id/classroom_id/exam_id/
  const { data: sessionRow } = await db
    .from("exam_sessions")
    .select(
      `
      id,
      exam_id,
      classroom_id,
      classrooms (
        id,
        term_id
      )
    `
    )
    .eq("id", sessionId)
    .maybeSingle();

  if (!sessionRow) {
    return NextResponse.json(
      { error: "ไม่พบข้อมูลห้องสอบ" },
      { status: 404, headers: NO_CACHE }
    );
  }

  const classroomMeta = Array.isArray(sessionRow.classrooms)
    ? sessionRow.classrooms[0]
    : sessionRow.classrooms;
  const termId = classroomMeta?.term_id ?? "unknown-term";
  const classroomId = sessionRow.classroom_id;
  const examId = sessionRow.exam_id;

  // ตรวจสอบข้อคำถามว่าเป็นประเภท photo และดึง path เดิม (ถ้ามี)
  const { data: questionRow } = await db
    .from("questions")
    .select("id, q_type, exam_id")
    .eq("id", questionId)
    .eq("exam_id", examId)
    .maybeSingle();

  if (!questionRow || questionRow.q_type !== "photo") {
    return NextResponse.json(
      { error: "ข้อคำถามนี้ไม่รองรับการอัปโหลดรูปภาพ" },
      { status: 400, headers: NO_CACHE }
    );
  }

  const { data: existingAnswer } = await db
    .from("answers")
    .select("id, photo_storage_path")
    .eq("attempt_id", attemptId)
    .eq("question_id", questionId)
    .maybeSingle();

  if (!existingAnswer) {
    return NextResponse.json(
      { error: "ไม่พบรายการคำตอบของข้อนี้ในรอบสอบ" },
      { status: 404, headers: NO_CACHE }
    );
  }

  const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
  const storagePath = `${termId}/${classroomId}/${examId}/${attemptId}_${questionId}_${Date.now()}.${ext}`;

  const buffer = Buffer.from(await file.arrayBuffer());

  const { error: uploadError } = await db.storage
    .from(BUCKET_NAME)
    .upload(storagePath, buffer, {
      contentType: file.type,
      upsert: true,
    });

  if (uploadError) {
    return NextResponse.json(
      {
        error: `อัปโหลดรูปไม่สำเร็จ: ${uploadError.message} (กรุณาตรวจสอบว่าสร้าง bucket "student-work" ใน Supabase Storage แล้ว)`,
      },
      { status: 500, headers: NO_CACHE }
    );
  }

  // บันทึก path ลงตาราง answers
  const { error: dbUpdateError } = await db
    .from("answers")
    .update({ photo_storage_path: storagePath })
    .eq("id", existingAnswer.id);

  if (dbUpdateError) {
    await db.storage.from(BUCKET_NAME).remove([storagePath]);
    return NextResponse.json(
      { error: `บันทึกตำแหน่งรูปภาพไม่สำเร็จ: ${dbUpdateError.message}` },
      { status: 500, headers: NO_CACHE }
    );
  }

  // ลบไฟล์รูปเดิมหากนักเรียนถ่ายรูปใหม่ทับ
  if (
    existingAnswer.photo_storage_path &&
    existingAnswer.photo_storage_path !== storagePath
  ) {
    await db.storage
      .from(BUCKET_NAME)
      .remove([existingAnswer.photo_storage_path]);
  }

  const { data: signedData } = await db.storage
    .from(BUCKET_NAME)
    .createSignedUrl(storagePath, 3600);

  return NextResponse.json(
    {
      ok: true,
      photo_storage_path: storagePath,
      photo_signed_url: signedData?.signedUrl ?? null,
      size_bytes: file.size,
    },
    { status: 200, headers: NO_CACHE }
  );
}
