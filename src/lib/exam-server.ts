import {
  createServiceRoleClient,
  hasServiceRoleKey,
} from "@/lib/supabase/admin";
import type { AuthenticatedStudent } from "@/lib/auth/student";
import {
  computeBestScore,
  gradeQuestionAnswer,
  renderQuestionForStudent,
  type GradedAnswerReview,
  type QuestionRecord,
  type RenderedParamsRecord,
  type RenderedQuestionForStudent,
  type StudentResponseJson,
} from "@/lib/exam-engine";

export interface StudentSessionSummary {
  session_id: string;
  is_open: boolean;
  reveal_answers: boolean;
  exam_id: string;
  exam_type: "pre" | "post";
  exam_title: string;
  time_limit_min: number;
  max_attempts: number;
  questions_count: number;
  lesson_id: string;
  lesson_title: string;
  best_score: number;
  attempts_count: number;
  has_in_progress: boolean;
}

interface RawSessionWithExam {
  id: string;
  exam_id: string;
  classroom_id: string;
  room_code_4digit: string;
  is_open: boolean;
  reveal_answers: boolean;
  opened_at: string | null;
  exams:
    | {
        id: string;
        lesson_id: string;
        exam_type: "pre" | "post";
        title: string | null;
        time_limit_min: number;
        max_attempts: number;
        questions_count: number;
        lessons:
          | { id: string; title: string }
          | Array<{ id: string; title: string }>
          | null;
      }
    | Array<{
        id: string;
        lesson_id: string;
        exam_type: "pre" | "post";
        title: string | null;
        time_limit_min: number;
        max_attempts: number;
        questions_count: number;
        lessons:
          | { id: string; title: string }
          | Array<{ id: string; title: string }>
          | null;
      }>
    | null;
}

export async function getClassroomExamSessionsForStudent(
  student: AuthenticatedStudent,
  options?: { lessonId?: string }
): Promise<StudentSessionSummary[]> {
  if (!hasServiceRoleKey() || !student.classroom?.id) return [];

  const db = createServiceRoleClient();
  const { data: sessions, error } = await db
    .from("exam_sessions")
    .select(
      `
      id,
      exam_id,
      classroom_id,
      room_code_4digit,
      is_open,
      reveal_answers,
      opened_at,
      exams (
        id,
        lesson_id,
        exam_type,
        title,
        time_limit_min,
        max_attempts,
        questions_count,
        lessons (
          id,
          title
        )
      )
    `
    )
    .eq("classroom_id", student.classroom.id)
    .order("created_at", { ascending: false })
    .returns<RawSessionWithExam[]>();

  if (error || !sessions || sessions.length === 0) return [];

  const sessionIds = sessions.map((s) => s.id);
  const { data: attempts } = await db
    .from("exam_attempts")
    .select("id, session_id, status, total_score")
    .eq("student_id", student.id)
    .in("session_id", sessionIds);

  const attemptsBySession = new Map<
    string,
    Array<{ id: string; status: string; total_score: number | string }>
  >();
  for (const a of attempts ?? []) {
    const list = attemptsBySession.get(a.session_id) ?? [];
    list.push(a);
    attemptsBySession.set(a.session_id, list);
  }

  const summaries: StudentSessionSummary[] = [];
  for (const s of sessions) {
    const exam = Array.isArray(s.exams) ? s.exams[0] : s.exams;
    if (!exam) continue;
    if (options?.lessonId && exam.lesson_id !== options.lessonId) continue;

    const lesson = Array.isArray(exam.lessons) ? exam.lessons[0] : exam.lessons;
    const myAttempts = attemptsBySession.get(s.id) ?? [];

    // แสดงห้องสอบที่เปิดอยู่ หรือห้องสอบที่เด็กเคยทำไว้แล้ว (เพื่อดูผล/เฉลย)
    if (!s.is_open && myAttempts.length === 0) continue;

    const effectiveMaxAttempts =
      exam.exam_type === "post" ? Math.max(2, exam.max_attempts) : exam.max_attempts;

    summaries.push({
      session_id: s.id,
      is_open: s.is_open,
      reveal_answers: s.reveal_answers,
      exam_id: exam.id,
      exam_type: exam.exam_type,
      exam_title:
        exam.title ||
        (exam.exam_type === "post" ? "แบบทดสอบหลังเรียน" : "แบบทดสอบก่อนเรียน"),
      time_limit_min: exam.time_limit_min,
      max_attempts: effectiveMaxAttempts,
      questions_count: exam.questions_count,
      lesson_id: exam.lesson_id,
      lesson_title: lesson?.title ?? "",
      best_score: computeBestScore(myAttempts),
      attempts_count: myAttempts.length,
      has_in_progress: myAttempts.some((a) => a.status === "in_progress"),
    });
  }

  return summaries;
}

export interface StudentExamStatePayload {
  session: {
    id: string;
    is_open: boolean;
    reveal_answers: boolean;
    exam: {
      id: string;
      exam_type: "pre" | "post";
      title: string;
      time_limit_min: number;
      max_attempts: number;
      questions_count: number;
      lesson_id: string;
      lesson_title: string;
    };
  };
  server_now: string;
  attempts: Array<{
    id: string;
    attempt_no: number;
    paper_code: string | null;
    status: string;
    total_score: number;
    tab_switch_count: number;
    tab_away_sec: number;
    started_at: string;
    submitted_at: string | null;
  }>;
  best_score: number;
  max_possible_score: number;
  active_attempt: {
    id: string;
    attempt_no: number;
    paper_code: string | null;
    started_at: string;
    expires_at: string;
    tab_switch_count: number;
    tab_away_sec: number;
    questions: RenderedQuestionForStudent[];
  } | null;
  reveal_review: Array<{
    attempt_no: number;
    total_score: number;
    items: Array<{
      question: RenderedQuestionForStudent;
      review: GradedAnswerReview;
    }>;
  }> | null;
}

interface AnswerDbRow {
  id: string;
  attempt_id: string;
  question_id: string;
  rendered_params_json: RenderedParamsRecord;
  student_response_json: StudentResponseJson;
  photo_storage_path: string | null;
  ai_draft_score: number | string | null;
  ai_draft_feedback: string | null;
  final_score: number | string | null;
  is_graded: boolean;
}

export async function loadStudentExamState(
  sessionId: string,
  student: AuthenticatedStudent
): Promise<{ state?: StudentExamStatePayload; error?: string; statusCode?: number }> {
  if (!hasServiceRoleKey()) {
    return { error: "ยังไม่ได้ตั้งค่า SUPABASE_SERVICE_ROLE_KEY", statusCode: 503 };
  }

  const db = createServiceRoleClient();
  const { data: sessionRow, error: sessError } = await db
    .from("exam_sessions")
    .select(
      `
      id,
      exam_id,
      classroom_id,
      room_code_4digit,
      is_open,
      reveal_answers,
      opened_at,
      exams (
        id,
        lesson_id,
        exam_type,
        title,
        time_limit_min,
        max_attempts,
        questions_count,
        lessons (
          id,
          title
        )
      )
    `
    )
    .eq("id", sessionId)
    .maybeSingle<RawSessionWithExam>();

  if (sessError || !sessionRow) {
    return { error: "ไม่พบห้องสอบนี้", statusCode: 404 };
  }

  if (student.classroom?.id !== sessionRow.classroom_id) {
    return { error: "ห้องสอบนี้ไม่ได้เปิดสำหรับห้องเรียนของคุณ", statusCode: 403 };
  }

  const exam = Array.isArray(sessionRow.exams)
    ? sessionRow.exams[0]
    : sessionRow.exams;
  if (!exam) {
    return { error: "ไม่พบข้อมูลชุดข้อสอบ", statusCode: 404 };
  }

  const lesson = Array.isArray(exam.lessons) ? exam.lessons[0] : exam.lessons;
  const effectiveMaxAttempts =
    exam.exam_type === "post" ? Math.max(2, exam.max_attempts) : exam.max_attempts;

  const [{ data: questionsRaw }, { data: attemptsRaw }] = await Promise.all([
    db
      .from("questions")
      .select("*")
      .eq("exam_id", exam.id)
      .order("sort_order", { ascending: true })
      .returns<QuestionRecord[]>(),
    db
      .from("exam_attempts")
      .select("*")
      .eq("session_id", sessionId)
      .eq("student_id", student.id)
      .order("attempt_no", { ascending: true }),
  ]);

  const questions = questionsRaw ?? [];
  const questionMap = new Map(questions.map((q) => [q.id, q]));
  const maxPossibleScore = questions.reduce(
    (sum, q) => sum + (Number(q.points) || 1),
    0
  );

  const attempts = (attemptsRaw ?? []).map((a) => ({
    id: a.id as string,
    attempt_no: Number(a.attempt_no),
    paper_code: (a.paper_code as string | null) ?? null,
    status: a.status as string,
    total_score: Number(a.total_score) || 0,
    tab_switch_count: Number(a.tab_switch_count) || 0,
    tab_away_sec: Number(a.tab_away_sec) || 0,
    started_at: a.started_at as string,
    submitted_at: (a.submitted_at as string | null) ?? null,
  }));

  const inProgressAttempt = attempts.find((a) => a.status === "in_progress") ?? null;
  let activeAttemptPayload: StudentExamStatePayload["active_attempt"] = null;

  if (inProgressAttempt) {
    const { data: answerRows } = await db
      .from("answers")
      .select(
        "id, attempt_id, question_id, rendered_params_json, student_response_json, photo_storage_path, ai_draft_score, ai_draft_feedback, final_score, is_graded"
      )
      .eq("attempt_id", inProgressAttempt.id)
      .returns<AnswerDbRow[]>();

    const renderedQuestions: RenderedQuestionForStudent[] = [];
    for (const ans of answerRows ?? []) {
      const q = questionMap.get(ans.question_id);
      if (!q) continue;
      let signedUrl: string | null = null;
      if (ans.photo_storage_path) {
        const { data: signed } = await db.storage
          .from("student-work")
          .createSignedUrl(ans.photo_storage_path, 3600);
        signedUrl = signed?.signedUrl ?? null;
      }
      renderedQuestions.push({
        ...renderQuestionForStudent(
          q,
          ans.rendered_params_json,
          ans.student_response_json
        ),
        photo_storage_path: ans.photo_storage_path,
        photo_signed_url: signedUrl,
      });
    }
    renderedQuestions.sort((a, b) => a.question_order - b.question_order);

    const startedMs = new Date(inProgressAttempt.started_at).getTime();
    const expiresAt = new Date(
      startedMs + exam.time_limit_min * 60 * 1000
    ).toISOString();

    activeAttemptPayload = {
      id: inProgressAttempt.id,
      attempt_no: inProgressAttempt.attempt_no,
      paper_code: inProgressAttempt.paper_code,
      started_at: inProgressAttempt.started_at,
      expires_at: expiresAt,
      tab_switch_count: inProgressAttempt.tab_switch_count,
      tab_away_sec: inProgressAttempt.tab_away_sec,
      questions: renderedQuestions,
    };
  }

  // ส่งเฉลยเฉพาะเมื่อครูกดปุ่ม "เปิดเฉลยทั้งห้อง" (reveal_answers = true) และเด็กส่งข้อสอบแล้ว
  let revealReview: StudentExamStatePayload["reveal_review"] = null;
  const submittedAttempts = attempts.filter(
    (a) => a.status === "submitted" || a.status === "graded"
  );

  if (sessionRow.reveal_answers && submittedAttempts.length > 0) {
    const submittedIds = submittedAttempts.map((a) => a.id);
    const { data: allAnswers } = await db
      .from("answers")
      .select(
        "id, attempt_id, question_id, rendered_params_json, student_response_json, photo_storage_path, ai_draft_score, ai_draft_feedback, final_score, is_graded"
      )
      .in("attempt_id", submittedIds)
      .returns<AnswerDbRow[]>();

    const byAttempt = new Map<string, AnswerDbRow[]>();
    for (const ans of allAnswers ?? []) {
      const list = byAttempt.get(ans.attempt_id) ?? [];
      list.push(ans);
      byAttempt.set(ans.attempt_id, list);
    }

    revealReview = submittedAttempts.map((att) => {
      const rows = byAttempt.get(att.id) ?? [];
      const items = rows
        .map((ans) => {
          const q = questionMap.get(ans.question_id);
          if (!q) return null;
          const rendered = {
            ...renderQuestionForStudent(
              q,
              ans.rendered_params_json,
              ans.student_response_json
            ),
            photo_storage_path: ans.photo_storage_path,
          };
          const baseReview = gradeQuestionAnswer(
            q,
            ans.rendered_params_json,
            ans.student_response_json
          );
          const review: GradedAnswerReview =
            q.q_type === "photo" && ans.is_graded
              ? {
                  ...baseReview,
                  earned_score: Number(ans.final_score) || 0,
                  is_correct: (Number(ans.final_score) || 0) >= baseReview.max_points,
                  explanation_latex:
                    ans.ai_draft_feedback ?? baseReview.explanation_latex,
                }
              : baseReview;
          return { question: rendered, review };
        })
        .filter((item): item is NonNullable<typeof item> => item !== null)
        .sort((a, b) => a.question.question_order - b.question.question_order);

      return {
        attempt_no: att.attempt_no,
        total_score: att.total_score,
        items,
      };
    });
  }

  const effectiveMaxPossibleScore =
    activeAttemptPayload && activeAttemptPayload.questions.length > 0
      ? activeAttemptPayload.questions.reduce(
          (sum, q) => sum + (Number(q.points) || 1),
          0
        )
      : maxPossibleScore;

  return {
    state: {
      session: {
        id: sessionRow.id,
        is_open: sessionRow.is_open,
        reveal_answers: sessionRow.reveal_answers,
        exam: {
          id: exam.id,
          exam_type: exam.exam_type,
          title:
            exam.title ||
            (exam.exam_type === "post"
              ? "แบบทดสอบหลังเรียน"
              : "แบบทดสอบก่อนเรียน"),
          time_limit_min: exam.time_limit_min,
          max_attempts: effectiveMaxAttempts,
          questions_count:
            activeAttemptPayload && activeAttemptPayload.questions.length > 0
              ? activeAttemptPayload.questions.length
              : questions.length,
          lesson_id: exam.lesson_id,
          lesson_title: lesson?.title ?? "",
        },
      },
      server_now: new Date().toISOString(),
      attempts,
      best_score: computeBestScore(attempts),
      max_possible_score: effectiveMaxPossibleScore,
      active_attempt: activeAttemptPayload,
      reveal_review: revealReview,
    },
  };
}

/**
 * คำนวณร้อยละคะแนน Pre-test สูงสุดของนักเรียนในบทเรียนที่ระบุ
 * คืนค่า null หากนักเรียนยังไม่เคยส่ง Pre-test ของบทนี้
 */
export async function getStudentLessonPreTestScorePct(
  student: AuthenticatedStudent,
  lessonId: string
): Promise<number | null> {
  if (!hasServiceRoleKey() || !student.classroom?.id) return null;

  const db = createServiceRoleClient();
  const { data: preExams } = await db
    .from("exams")
    .select("id")
    .eq("lesson_id", lessonId)
    .eq("exam_type", "pre");

  const examIds = (preExams ?? []).map((e) => e.id as string);
  if (examIds.length === 0) return null;

  const { data: sessions } = await db
    .from("exam_sessions")
    .select("id, exam_id")
    .in("exam_id", examIds);

  const sessionIds = (sessions ?? []).map((s) => s.id as string);
  if (sessionIds.length === 0) return null;

  const { data: attempts } = await db
    .from("exam_attempts")
    .select("id, status, total_score")
    .eq("student_id", student.id)
    .in("session_id", sessionIds)
    .in("status", ["submitted", "graded"]);

  const completed = attempts ?? [];
  if (completed.length === 0) return null;

  const attemptIds = completed.map((a) => a.id as string);
  const { data: ansRows } = await db
    .from("answers")
    .select("attempt_id, question_id")
    .in("attempt_id", attemptIds);

  const { data: qRows } = await db
    .from("questions")
    .select("id, points")
    .in("exam_id", examIds);

  const pointMap = new Map<string, number>();
  for (const q of qRows ?? []) {
    pointMap.set(q.id as string, Number(q.points) || 1);
  }

  const maxByAttempt = new Map<string, number>();
  for (const a of ansRows ?? []) {
    const aid = a.attempt_id as string;
    const pts = pointMap.get(a.question_id as string) ?? 1;
    maxByAttempt.set(aid, (maxByAttempt.get(aid) ?? 0) + pts);
  }

  let bestPct: number | null = null;
  for (const att of completed) {
    const aid = att.id as string;
    const maxPts = maxByAttempt.get(aid) ?? 0;
    if (maxPts <= 0) continue;
    const pct = Math.min(
      100,
      Math.max(0, ((Number(att.total_score) || 0) / maxPts) * 100)
    );
    if (bestPct === null || pct > bestPct) {
      bestPct = pct;
    }
  }

  return bestPct !== null ? Math.round(bestPct * 10) / 10 : null;
}
