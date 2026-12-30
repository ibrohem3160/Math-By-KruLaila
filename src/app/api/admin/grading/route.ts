import { NextResponse, type NextRequest, connection } from "next/server";
import { requireAdminApi } from "@/lib/auth/admin";
import {
  interpolateMathTemplate,
  type AnswerKeyJson,
  type RenderedParamsRecord,
} from "@/lib/exam-engine";

const NO_CACHE = { "Cache-Control": "no-store, max-age=0" };
const BUCKET_NAME = "student-work";

interface RawGradingAnswer {
  id: string;
  attempt_id: string;
  question_id: string;
  rendered_params_json: RenderedParamsRecord;
  photo_storage_path: string | null;
  ai_draft_score: number | string | null;
  ai_draft_feedback: string | null;
  final_score: number | string | null;
  is_graded: boolean;
  updated_at: string;
  questions:
    | {
        id: string;
        exam_id: string;
        q_type: string;
        prompt_latex: string;
        answer_key_json: AnswerKeyJson;
        points: number | string;
        exams:
          | {
              id: string;
              title: string | null;
              exam_type: "pre" | "post";
            }
          | Array<{
              id: string;
              title: string | null;
              exam_type: "pre" | "post";
            }>
          | null;
      }
    | Array<{
        id: string;
        exam_id: string;
        q_type: string;
        prompt_latex: string;
        answer_key_json: AnswerKeyJson;
        points: number | string;
        exams:
          | {
              id: string;
              title: string | null;
              exam_type: "pre" | "post";
            }
          | Array<{
              id: string;
              title: string | null;
              exam_type: "pre" | "post";
            }>
          | null;
      }>
    | null;
  exam_attempts:
    | {
        id: string;
        session_id: string;
        student_id: string;
        attempt_no: number;
        paper_code: string | null;
        status: string;
        total_score: number | string;
        submitted_at: string | null;
        students:
          | {
              id: string;
              student_code: string;
              full_name: string;
              nickname: string | null;
              classrooms:
                | {
                    id: string;
                    term_id: string;
                    grade_level: number;
                    room_number: string;
                    academic_terms:
                      | { id: string; year: number; semester: number }
                      | Array<{ id: string; year: number; semester: number }>
                      | null;
                  }
                | Array<{
                    id: string;
                    term_id: string;
                    grade_level: number;
                    room_number: string;
                    academic_terms:
                      | { id: string; year: number; semester: number }
                      | Array<{ id: string; year: number; semester: number }>
                      | null;
                  }>
                | null;
            }
          | Array<{
              id: string;
              student_code: string;
              full_name: string;
              nickname: string | null;
              classrooms:
                | {
                    id: string;
                    term_id: string;
                    grade_level: number;
                    room_number: string;
                    academic_terms:
                      | { id: string; year: number; semester: number }
                      | Array<{ id: string; year: number; semester: number }>
                      | null;
                  }
                | Array<{
                    id: string;
                    term_id: string;
                    grade_level: number;
                    room_number: string;
                    academic_terms:
                      | { id: string; year: number; semester: number }
                      | Array<{ id: string; year: number; semester: number }>
                      | null;
                  }>
                | null;
            }>
          | null;
      }
    | Array<{
        id: string;
        session_id: string;
        student_id: string;
        attempt_no: number;
        paper_code: string | null;
        status: string;
        total_score: number | string;
        submitted_at: string | null;
        students:
          | {
              id: string;
              student_code: string;
              full_name: string;
              nickname: string | null;
              classrooms:
                | {
                    id: string;
                    term_id: string;
                    grade_level: number;
                    room_number: string;
                    academic_terms:
                      | { id: string; year: number; semester: number }
                      | Array<{ id: string; year: number; semester: number }>
                      | null;
                  }
                | Array<{
                    id: string;
                    term_id: string;
                    grade_level: number;
                    room_number: string;
                    academic_terms:
                      | { id: string; year: number; semester: number }
                      | Array<{ id: string; year: number; semester: number }>
                      | null;
                  }>
                | null;
            }
          | Array<{
              id: string;
              student_code: string;
              full_name: string;
              nickname: string | null;
              classrooms:
                | {
                    id: string;
                    term_id: string;
                    grade_level: number;
                    room_number: string;
                    academic_terms:
                      | { id: string; year: number; semester: number }
                      | Array<{ id: string; year: number; semester: number }>
                      | null;
                  }
                | Array<{
                    id: string;
                    term_id: string;
                    grade_level: number;
                    room_number: string;
                    academic_terms:
                      | { id: string; year: number; semester: number }
                      | Array<{ id: string; year: number; semester: number }>
                      | null;
                  }>
                | null;
            }>
          | null;
      }>
    | null;
}

export async function GET(request: NextRequest) {
  await connection();
  const auth = await requireAdminApi();
  if ("errorResponse" in auth) return auth.errorResponse;

  const statusFilter = request.nextUrl.searchParams.get("status") ?? "all";
  const classroomFilter = request.nextUrl.searchParams.get("classroom_id") ?? "";
  const examFilter = request.nextUrl.searchParams.get("exam_id") ?? "";

  const { data, error } = await auth.db
    .from("answers")
    .select(
      `
      id,
      attempt_id,
      question_id,
      rendered_params_json,
      photo_storage_path,
      ai_draft_score,
      ai_draft_feedback,
      final_score,
      is_graded,
      updated_at,
      questions!inner (
        id,
        exam_id,
        q_type,
        prompt_latex,
        answer_key_json,
        points,
        exams (
          id,
          title,
          exam_type
        )
      ),
      exam_attempts!inner (
        id,
        session_id,
        student_id,
        attempt_no,
        paper_code,
        status,
        total_score,
        submitted_at,
        students (
          id,
          student_code,
          full_name,
          nickname,
          classrooms (
            id,
            term_id,
            grade_level,
            room_number,
            academic_terms (
              id,
              year,
              semester
            )
          )
        )
      )
    `
    )
    .eq("questions.q_type", "photo")
    .order("updated_at", { ascending: false })
    .returns<RawGradingAnswer[]>();

  if (error) {
    return NextResponse.json(
      { error: `ไม่สามารถดึงรายการข้อสอบแสดงวิธีทำได้: ${error.message}` },
      { status: 500, headers: NO_CACHE }
    );
  }

  const items = [];
  for (const row of data ?? []) {
    const q = Array.isArray(row.questions) ? row.questions[0] : row.questions;
    const att = Array.isArray(row.exam_attempts)
      ? row.exam_attempts[0]
      : row.exam_attempts;
    if (!q || !att) continue;

    // กรองเฉพาะที่นักเรียนส่งข้อสอบแล้ว (หรืออัปโหลดรูปแล้ว)
    if (att.status === "in_progress" && !row.photo_storage_path) continue;

    const student = Array.isArray(att.students) ? att.students[0] : att.students;
    const classroom = student
      ? Array.isArray(student.classrooms)
        ? student.classrooms[0]
        : student.classrooms
      : null;
    const term = classroom
      ? Array.isArray(classroom.academic_terms)
        ? classroom.academic_terms[0]
        : classroom.academic_terms
      : null;
    const exam = Array.isArray(q.exams) ? q.exams[0] : q.exams;

    if (classroomFilter && classroom?.id !== classroomFilter) continue;
    if (examFilter && q.exam_id !== examFilter) continue;
    if (statusFilter === "pending" && row.is_graded) continue;
    if (statusFilter === "graded" && !row.is_graded) continue;

    let photoSignedUrl: string | null = null;
    if (row.photo_storage_path) {
      const { data: signed } = await auth.db.storage
        .from(BUCKET_NAME)
        .createSignedUrl(row.photo_storage_path, 3600);
      photoSignedUrl = signed?.signedUrl ?? null;
    }

    const vars = row.rendered_params_json?.vars ?? {};
    const answerKey = q.answer_key_json ?? {};

    items.push({
      answer_id: row.id,
      attempt_id: row.attempt_id,
      attempt_no: att.attempt_no,
      attempt_status: att.status,
      attempt_total_score: Number(att.total_score) || 0,
      paper_code: att.paper_code,
      student_code: student?.student_code ?? "-",
      student_name: student?.full_name ?? "ไม่ทราบชื่อ",
      classroom_id: classroom?.id ?? "",
      classroom_label: classroom
        ? `ม.${classroom.grade_level}/${classroom.room_number}`
        : "-",
      term_label: term ? `${term.semester}/${term.year}` : "-",
      exam_id: q.exam_id,
      exam_title: exam?.title || "ชุดข้อสอบ",
      exam_type: exam?.exam_type ?? "post",
      max_points: Number(q.points) || 1,
      rendered_prompt: interpolateMathTemplate(q.prompt_latex, vars),
      rendered_vars: vars,
      rendered_rubric: answerKey.rubric
        ? interpolateMathTemplate(answerKey.rubric, vars)
        : null,
      rendered_explanation: answerKey.explanation_latex
        ? interpolateMathTemplate(answerKey.explanation_latex, vars)
        : null,
      photo_storage_path: row.photo_storage_path,
      photo_signed_url: photoSignedUrl,
      ai_draft_score:
        row.ai_draft_score !== null ? Number(row.ai_draft_score) : null,
      ai_draft_feedback: row.ai_draft_feedback,
      final_score: row.final_score !== null ? Number(row.final_score) : null,
      is_graded: row.is_graded,
      updated_at: row.updated_at,
    });
  }

  return NextResponse.json({ items }, { status: 200, headers: NO_CACHE });
}

export async function PATCH(request: NextRequest) {
  await connection();
  const auth = await requireAdminApi();
  if ("errorResponse" in auth) return auth.errorResponse;

  let body: {
    answer_id?: unknown;
    final_score?: unknown;
    feedback?: unknown;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "ข้อมูลไม่ถูกต้อง" }, { status: 400 });
  }

  const answerId =
    typeof body.answer_id === "string" ? body.answer_id.trim() : "";
  const rawScore = Number(body.final_score);
  const feedback =
    typeof body.feedback === "string" ? body.feedback.trim() : undefined;

  if (!answerId || !Number.isFinite(rawScore) || rawScore < 0) {
    return NextResponse.json(
      { error: "กรุณาระบุ answer_id และคะแนนให้ถูกต้อง" },
      { status: 400, headers: NO_CACHE }
    );
  }

  // ดึงข้อมูลข้อคำถามเพื่อตรวจคะแนนเต็มและรหัสรอบสอบ
  const { data: answerRow, error: fetchError } = await auth.db
    .from("answers")
    .select(
      `
      id,
      attempt_id,
      questions ( points )
    `
    )
    .eq("id", answerId)
    .maybeSingle();

  if (fetchError || !answerRow) {
    return NextResponse.json(
      { error: "ไม่พบรายการคำตอบนี้" },
      { status: 404, headers: NO_CACHE }
    );
  }

  const qMeta = Array.isArray(answerRow.questions)
    ? answerRow.questions[0]
    : answerRow.questions;
  const maxPoints = Number(qMeta?.points) || 1;
  const clampedScore =
    Math.round(Math.min(maxPoints, Math.max(0, rawScore)) * 100) / 100;

  const updatePayload: Record<string, unknown> = {
    final_score: clampedScore,
    is_graded: true,
  };
  if (feedback !== undefined) {
    updatePayload.ai_draft_feedback = feedback || null;
  }

  const { error: updateErr } = await auth.db
    .from("answers")
    .update(updatePayload)
    .eq("id", answerId);

  if (updateErr) {
    return NextResponse.json(
      { error: `บันทึกคะแนนไม่สำเร็จ: ${updateErr.message}` },
      { status: 500, headers: NO_CACHE }
    );
  }

  // คำนวณคะแนนรวม total_score ของรอบสอบนั้นใหม่ทั้งหมดอัตโนมัติ
  const { data: allAnswers } = await auth.db
    .from("answers")
    .select("final_score, is_graded")
    .eq("attempt_id", answerRow.attempt_id);

  const answerList = allAnswers ?? [];
  const totalScore =
    Math.round(
      answerList.reduce((sum, a) => sum + (Number(a.final_score) || 0), 0) * 100
    ) / 100;
  const allGraded =
    answerList.length > 0 && answerList.every((a) => Boolean(a.is_graded));

  await auth.db
    .from("exam_attempts")
    .update({
      total_score: totalScore,
      status: allGraded ? "graded" : "submitted",
    })
    .eq("id", answerRow.attempt_id);

  return NextResponse.json(
    {
      ok: true,
      answer_id: answerId,
      final_score: clampedScore,
      is_graded: true,
      attempt_id: answerRow.attempt_id,
      attempt_total_score: totalScore,
      attempt_status: allGraded ? "graded" : "submitted",
    },
    { status: 200, headers: NO_CACHE }
  );
}
