import { NextResponse, type NextRequest, connection } from "next/server";
import { requireAdminApi } from "@/lib/auth/admin";
import { parseCheckpoints, parseExtraVideos } from "@/lib/curriculum";
import {
  normalizeDifficultyLevel,
  parseContentByLevel,
  parseLevelMix,
} from "@/lib/difficulty";
import type { QuestionType } from "@/lib/exam-engine";

const NO_CACHE = { "Cache-Control": "no-store, max-age=0" };
const VALID_Q_TYPES = new Set<QuestionType>(["mc", "fill", "step", "photo"]);

interface ImportQuestionInput {
  q_type?: unknown;
  difficulty_level?: unknown;
  points?: unknown;
  sort_order?: unknown;
  prompt_latex?: unknown;
  param_template_json?: unknown;
  choices_json?: unknown;
  answer_key_json?: unknown;
  graph_image_url?: unknown;
}

interface ImportExamInput {
  exam_type?: unknown;
  title?: unknown;
  time_limit_min?: unknown;
  max_attempts?: unknown;
  level_mix_json?: unknown;
  questions?: unknown;
}

interface BulkImportPayload {
  lesson_id?: unknown;
  subject_id?: unknown;
  subject_code?: unknown;
  chapter_no?: unknown;
  title?: unknown;
  indicator_code?: unknown;
  youtube_url?: unknown;
  extra_videos_json?: unknown;
  desmos_url?: unknown;
  drive_pdf_url?: unknown;
  notebooklm_audio_url?: unknown;
  gem_tutor_url?: unknown;
  is_published?: unknown;
  content_by_level_json?: unknown;
  checkpoints_json?: unknown;
  exams?: unknown;
  // ทางลัด: รองรับส่ง questions เดี่ยวๆ เข้า exam_id ที่มีอยู่แล้วจากหน้า /admin/exams
  exam_id?: unknown;
  questions?: unknown;
}

function cleanNullableUrl(val: unknown): string | null {
  if (typeof val !== "string") return null;
  const trimmed = val.trim();
  return trimmed ? trimmed : null;
}

function normalizeQuestionRows(rawQuestions: unknown, examId: string, startOrder = 1) {
  if (!Array.isArray(rawQuestions)) return [];
  const rows: Array<Record<string, unknown>> = [];

  rawQuestions.forEach((raw, idx) => {
    if (!raw || typeof raw !== "object") return;
    const item = raw as ImportQuestionInput;
    const qType =
      typeof item.q_type === "string" &&
      VALID_Q_TYPES.has(item.q_type as QuestionType)
        ? (item.q_type as QuestionType)
        : "mc";
    const promptLatex =
      typeof item.prompt_latex === "string" ? item.prompt_latex.trim() : "";
    if (!promptLatex) return;

    const points = Math.max(0, Number(item.points) || 1);
    const sortOrder = Number.isFinite(Number(item.sort_order))
      ? Math.floor(Number(item.sort_order))
      : startOrder + idx;

    rows.push({
      exam_id: examId,
      q_type: qType,
      difficulty_level: normalizeDifficultyLevel(item.difficulty_level),
      prompt_latex: promptLatex,
      param_template_json:
        item.param_template_json && typeof item.param_template_json === "object"
          ? item.param_template_json
          : {},
      choices_json: Array.isArray(item.choices_json) ? item.choices_json : [],
      answer_key_json:
        item.answer_key_json && typeof item.answer_key_json === "object"
          ? item.answer_key_json
          : {},
      graph_image_url: cleanNullableUrl(item.graph_image_url),
      points,
      sort_order: sortOrder,
    });
  });

  return rows;
}

export async function POST(request: NextRequest) {
  await connection();
  const auth = await requireAdminApi();
  if ("errorResponse" in auth) return auth.errorResponse;

  let body: BulkImportPayload;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "รูปแบบ JSON ไม่ถูกต้อง" },
      { status: 400, headers: NO_CACHE }
    );
  }

  // โหมดที่ 1: นำเข้าเฉพาะข้อคำถามเข้าชุดข้อสอบที่เลือกอยู่ (exam_id)
  if (
    typeof body.exam_id === "string" &&
    body.exam_id.trim() &&
    Array.isArray(body.questions)
  ) {
    const examId = body.exam_id.trim();
    const { data: examExists } = await auth.db
      .from("exams")
      .select("id, questions_count")
      .eq("id", examId)
      .maybeSingle();

    if (!examExists) {
      return NextResponse.json(
        { error: "ไม่พบชุดข้อสอบที่ระบุ" },
        { status: 404, headers: NO_CACHE }
      );
    }

    const startOrder = (Number(examExists.questions_count) || 0) + 1;
    const rows = normalizeQuestionRows(body.questions, examId, startOrder);
    if (rows.length === 0) {
      return NextResponse.json(
        { error: "ไม่พบข้อคำถามที่ถูกต้องใน JSON" },
        { status: 400, headers: NO_CACHE }
      );
    }

    const { error: insertError } = await auth.db.from("questions").insert(rows);
    if (insertError) {
      return NextResponse.json(
        { error: `เพิ่มข้อสอบไม่สำเร็จ: ${insertError.message}` },
        { status: 400, headers: NO_CACHE }
      );
    }

    const { count } = await auth.db
      .from("questions")
      .select("id", { count: "exact", head: true })
      .eq("exam_id", examId);

    if (typeof count === "number") {
      await auth.db
        .from("exams")
        .update({ questions_count: count })
        .eq("id", examId);
    }

    return NextResponse.json(
      {
        ok: true,
        mode: "questions_only",
        exam_id: examId,
        questions_created: rows.length,
      },
      { status: 201, headers: NO_CACHE }
    );
  }

  // โหมดที่ 2: นำเข้าทั้งบทเรียน (content_by_level_json + checkpoints_json + exams/questions)
  let targetLessonId =
    typeof body.lesson_id === "string" && body.lesson_id.trim()
      ? body.lesson_id.trim()
      : null;

  let subjectId =
    typeof body.subject_id === "string" && body.subject_id.trim()
      ? body.subject_id.trim()
      : null;

  if (!subjectId && typeof body.subject_code === "string" && body.subject_code.trim()) {
    const { data: subj } = await auth.db
      .from("subjects")
      .select("id")
      .eq("code", body.subject_code.trim())
      .maybeSingle();
    if (subj?.id) subjectId = subj.id as string;
  }

  let targetLessonTitle =
    typeof body.title === "string" ? body.title.trim() : "";
  let targetIndicatorId: string | null = null;

  if (targetLessonId) {
    const { data: existingLesson } = await auth.db
      .from("lessons")
      .select("id, subject_id, indicator_id, title")
      .eq("id", targetLessonId)
      .maybeSingle();

    if (!existingLesson) {
      return NextResponse.json(
        { error: "ไม่พบบทเรียนที่เลือกสำหรับนำเข้า" },
        { status: 404, headers: NO_CACHE }
      );
    }
    subjectId = existingLesson.subject_id as string;
    targetIndicatorId = (existingLesson.indicator_id as string | null) ?? null;
    if (!targetLessonTitle) targetLessonTitle = existingLesson.title as string;
  } else if (subjectId && Number.isInteger(Number(body.chapter_no)) && Number(body.chapter_no) >= 1) {
    const chapterNo = Number(body.chapter_no);
    const { data: matched } = await auth.db
      .from("lessons")
      .select("id, indicator_id, title")
      .eq("subject_id", subjectId)
      .eq("chapter_no", chapterNo)
      .maybeSingle();

    if (matched) {
      targetLessonId = matched.id as string;
      targetIndicatorId = (matched.indicator_id as string | null) ?? null;
      if (!targetLessonTitle) targetLessonTitle = matched.title as string;
    }
  }

  // ค้นหา indicator_id จาก indicator_code หากระบุมา
  if (
    subjectId &&
    typeof body.indicator_code === "string" &&
    body.indicator_code.trim()
  ) {
    const { data: ind } = await auth.db
      .from("obec_indicators")
      .select("id")
      .eq("subject_id", subjectId)
      .eq("indicator_code", body.indicator_code.trim())
      .maybeSingle();
    if (ind?.id) targetIndicatorId = ind.id as string;
  }

  const parsedLevels =
    body.content_by_level_json !== undefined
      ? parseContentByLevel(body.content_by_level_json)
      : undefined;
  const parsedCheckpoints =
    body.checkpoints_json !== undefined
      ? parseCheckpoints(body.checkpoints_json)
      : undefined;
  const parsedExtraVideos =
    body.extra_videos_json !== undefined
      ? parseExtraVideos(body.extra_videos_json)
      : undefined;

  if (targetLessonId) {
    const updatePayload: Record<string, unknown> = {};
    if (targetLessonTitle) updatePayload.title = targetLessonTitle;
    if (targetIndicatorId) updatePayload.indicator_id = targetIndicatorId;
    if (body.youtube_url !== undefined)
      updatePayload.youtube_url = cleanNullableUrl(body.youtube_url);
    if (body.desmos_url !== undefined)
      updatePayload.desmos_url = cleanNullableUrl(body.desmos_url);
    if (body.drive_pdf_url !== undefined)
      updatePayload.drive_pdf_url = cleanNullableUrl(body.drive_pdf_url);
    if (body.notebooklm_audio_url !== undefined)
      updatePayload.notebooklm_audio_url = cleanNullableUrl(
        body.notebooklm_audio_url
      );
    if (body.gem_tutor_url !== undefined)
      updatePayload.gem_tutor_url = cleanNullableUrl(body.gem_tutor_url);
    if (typeof body.is_published === "boolean")
      updatePayload.is_published = body.is_published;
    if (parsedExtraVideos !== undefined)
      updatePayload.extra_videos_json = parsedExtraVideos;
    if (parsedCheckpoints !== undefined)
      updatePayload.checkpoints_json = parsedCheckpoints;
    if (parsedLevels !== undefined && Object.keys(parsedLevels).length > 0)
      updatePayload.content_by_level_json = parsedLevels;

    if (Object.keys(updatePayload).length > 0) {
      const { error: updErr } = await auth.db
        .from("lessons")
        .update(updatePayload)
        .eq("id", targetLessonId);
      if (updErr) {
        return NextResponse.json(
          { error: `อัปเดตบทเรียนไม่สำเร็จ: ${updErr.message}` },
          { status: 400, headers: NO_CACHE }
        );
      }
    }
  } else {
    const chapterNo = Number(body.chapter_no);
    if (!subjectId || !targetLessonTitle || !Number.isInteger(chapterNo) || chapterNo < 1) {
      return NextResponse.json(
        {
          error:
            "กรุณาเลือกบทเรียนเป้าหมาย หรือระบุ subject_code / subject_id, chapter_no และ title ให้ครบใน JSON",
        },
        { status: 400, headers: NO_CACHE }
      );
    }

    const { data: createdLesson, error: createErr } = await auth.db
      .from("lessons")
      .insert({
        subject_id: subjectId,
        indicator_id: targetIndicatorId,
        chapter_no: chapterNo,
        title: targetLessonTitle,
        youtube_url: cleanNullableUrl(body.youtube_url),
        extra_videos_json: parsedExtraVideos ?? [],
        checkpoints_json: parsedCheckpoints ?? [],
        content_by_level_json: parsedLevels ?? {},
        desmos_url: cleanNullableUrl(body.desmos_url),
        drive_pdf_url: cleanNullableUrl(body.drive_pdf_url),
        notebooklm_audio_url: cleanNullableUrl(body.notebooklm_audio_url),
        gem_tutor_url: cleanNullableUrl(body.gem_tutor_url),
        is_published:
          typeof body.is_published === "boolean" ? body.is_published : true,
      })
      .select("id, title")
      .single();

    if (createErr || !createdLesson) {
      return NextResponse.json(
        { error: createErr?.message ?? "สร้างบทเรียนไม่สำเร็จ" },
        { status: 400, headers: NO_CACHE }
      );
    }
    targetLessonId = createdLesson.id as string;
    targetLessonTitle = createdLesson.title as string;
  }

  // สร้างชุดข้อสอบและคลังข้อคำถาม (รองรับหลายชุดใน exams[] หรือ questions[] เดี่ยวๆ)
  let examsCreated = 0;
  let questionsCreated = 0;

  const examList: ImportExamInput[] = Array.isArray(body.exams)
    ? (body.exams as ImportExamInput[])
    : Array.isArray(body.questions) && body.questions.length > 0
      ? [
          {
            exam_type: "post",
            title: `ชุดข้อสอบนำเข้า (${targetLessonTitle})`,
            questions: body.questions,
          },
        ]
      : [];

  for (const examInput of examList) {
    if (!examInput || typeof examInput !== "object") continue;
    const examType = examInput.exam_type === "pre" ? "pre" : "post";
    const examTitle =
      typeof examInput.title === "string" && examInput.title.trim()
        ? examInput.title.trim()
        : examType === "pre"
          ? `แบบทดสอบก่อนเรียน (${targetLessonTitle})`
          : `แบบทดสอบหลังเรียน (${targetLessonTitle})`;
    const timeLimitMin = Math.max(
      1,
      Math.min(180, Number(examInput.time_limit_min) || 30)
    );
    const maxAttempts = Math.max(
      1,
      Math.min(2, Number(examInput.max_attempts) || (examType === "post" ? 2 : 1))
    );
    const levelMix = parseLevelMix(examInput.level_mix_json);

    const { data: createdExam, error: examErr } = await auth.db
      .from("exams")
      .insert({
        lesson_id: targetLessonId,
        indicator_id: targetIndicatorId,
        exam_type: examType,
        title: examTitle,
        time_limit_min: timeLimitMin,
        max_attempts: maxAttempts,
        questions_count: 0,
        level_mix_json: levelMix,
      })
      .select("id")
      .single();

    if (examErr || !createdExam) continue;
    examsCreated += 1;

    const qRows = normalizeQuestionRows(examInput.questions, createdExam.id as string, 1);
    if (qRows.length > 0) {
      const { error: qErr } = await auth.db.from("questions").insert(qRows);
      if (!qErr) {
        questionsCreated += qRows.length;
        await auth.db
          .from("exams")
          .update({ questions_count: qRows.length })
          .eq("id", createdExam.id);
      }
    }
  }

  return NextResponse.json(
    {
      ok: true,
      mode: "full_lesson",
      lesson_id: targetLessonId,
      lesson_title: targetLessonTitle,
      updated_levels: parsedLevels ? Object.keys(parsedLevels).length : 0,
      checkpoints_count: parsedCheckpoints ? parsedCheckpoints.length : 0,
      exams_created: examsCreated,
      questions_created: questionsCreated,
    },
    { status: 201, headers: NO_CACHE }
  );
}
