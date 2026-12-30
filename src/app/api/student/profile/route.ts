import { NextResponse, type NextRequest, connection } from "next/server";
import { getVerifiedStudentSession } from "@/lib/auth/student";
import {
  createServiceRoleClient,
  hasServiceRoleKey,
} from "@/lib/supabase/admin";
import {
  AVATAR_PRESET_MAP,
  DEFAULT_AVATAR_KEY,
  computeLevelInfo,
  computeStudentBadges,
} from "@/lib/gamification";

const NO_CACHE = { "Cache-Control": "no-store, max-age=0" };

interface AttemptHistoryRow {
  id: string;
  session_id: string;
  attempt_no: number;
  status: string;
  total_score: number | string;
  tab_switch_count: number;
  started_at: string;
  submitted_at: string | null;
  exam_sessions:
    | {
        id: string;
        exam_id: string;
        classrooms:
          | {
              grade_level: number;
              room_number: string;
              academic_terms:
                | { year: number; semester: number }
                | Array<{ year: number; semester: number }>
                | null;
            }
          | Array<{
              grade_level: number;
              room_number: string;
              academic_terms:
                | { year: number; semester: number }
                | Array<{ year: number; semester: number }>
                | null;
            }>
          | null;
        exams:
          | {
              id: string;
              title: string | null;
              exam_type: "pre" | "post";
              lessons:
                | {
                    title: string;
                    subjects:
                      | { code: string; name: string }
                      | Array<{ code: string; name: string }>
                      | null;
                  }
                | Array<{
                    title: string;
                    subjects:
                      | { code: string; name: string }
                      | Array<{ code: string; name: string }>
                      | null;
                  }>
                | null;
            }
          | Array<{
              id: string;
              title: string | null;
              exam_type: "pre" | "post";
              lessons:
                | {
                    title: string;
                    subjects:
                      | { code: string; name: string }
                      | Array<{ code: string; name: string }>
                      | null;
                  }
                | Array<{
                    title: string;
                    subjects:
                      | { code: string; name: string }
                      | Array<{ code: string; name: string }>
                      | null;
                  }>
                | null;
            }>
          | null;
      }
    | null;
}

export async function GET() {
  await connection();
  const auth = await getVerifiedStudentSession();
  if (auth.status !== "authenticated") {
    return NextResponse.json(
      { error: "กรุณาเข้าสู่ระบบนักเรียนก่อน", reason: auth.status },
      { status: 401, headers: NO_CACHE }
    );
  }

  if (!hasServiceRoleKey()) {
    return NextResponse.json(
      { error: "ยังไม่ได้ตั้งค่า SUPABASE_SERVICE_ROLE_KEY" },
      { status: 503, headers: NO_CACHE }
    );
  }

  const db = createServiceRoleClient();
  const student = auth.student;

  const [attemptsRes, approvedRewardsRes] = await Promise.all([
    db
      .from("exam_attempts")
      .select(
        `
        id,
        session_id,
        attempt_no,
        status,
        total_score,
        tab_switch_count,
        started_at,
        submitted_at,
        exam_sessions (
          id,
          exam_id,
          classrooms (
            grade_level,
            room_number,
            academic_terms ( year, semester )
          ),
          exams (
            id,
            title,
            exam_type,
            lessons (
              title,
              subjects ( code, name )
            )
          )
        )
      `
      )
      .eq("student_id", student.id)
      .order("started_at", { ascending: false })
      .returns<AttemptHistoryRow[]>(),
    db
      .from("reward_redemptions")
      .select("id", { count: "exact", head: true })
      .eq("student_id", student.id)
      .eq("status", "approved"),
  ]);

  const rawAttempts = attemptsRes.data ?? [];
  const examIds = Array.from(
    new Set(
      rawAttempts
        .map((a) => a.exam_sessions?.exam_id)
        .filter((id): id is string => Boolean(id))
    )
  );

  const maxPointsMap = new Map<string, number>();
  if (examIds.length > 0) {
    const { data: questions } = await db
      .from("questions")
      .select("exam_id, points")
      .in("exam_id", examIds);
    for (const q of questions ?? []) {
      const prev = maxPointsMap.get(q.exam_id) ?? 0;
      maxPointsMap.set(q.exam_id, Math.round((prev + (Number(q.points) || 0)) * 100) / 100);
    }
  }

  const history = rawAttempts.map((a) => {
    const session = a.exam_sessions;
    const classroom = session
      ? Array.isArray(session.classrooms)
        ? session.classrooms[0]
        : session.classrooms
      : null;
    const term = classroom
      ? Array.isArray(classroom.academic_terms)
        ? classroom.academic_terms[0]
        : classroom.academic_terms
      : null;
    const exam = session
      ? Array.isArray(session.exams)
        ? session.exams[0]
        : session.exams
      : null;
    const lesson = exam
      ? Array.isArray(exam.lessons)
        ? exam.lessons[0]
        : exam.lessons
      : null;
    const subject = lesson
      ? Array.isArray(lesson.subjects)
        ? lesson.subjects[0]
        : lesson.subjects
      : null;

    const maxPoints = exam ? maxPointsMap.get(exam.id) ?? 0 : 0;
    const score = Number(a.total_score) || 0;

    return {
      attempt_id: a.id,
      session_id: a.session_id,
      attempt_no: a.attempt_no,
      status: a.status,
      total_score: score,
      max_points: maxPoints,
      tab_switch_count: Number(a.tab_switch_count) || 0,
      submitted_at: a.submitted_at,
      started_at: a.started_at,
      exam_type: exam?.exam_type ?? "post",
      exam_title: exam?.title || "แบบทดสอบ",
      lesson_title: lesson?.title ?? "-",
      subject_code: subject?.code ?? "-",
      classroom_label: classroom
        ? `ม.${classroom.grade_level}/${classroom.room_number}`
        : "-",
      term_label: term ? `${term.semester}/${term.year}` : "-",
    };
  });

  const completed = history.filter(
    (h) => h.status === "submitted" || h.status === "graded"
  );
  const badges = computeStudentBadges({
    expPoints: student.exp_points,
    totalExamsTaken: completed.length,
    totalGradedExams: history.filter((h) => h.status === "graded").length,
    hasPerfectScore: completed.some(
      (h) => h.max_points > 0 && h.total_score >= h.max_points
    ),
    hasFairPlayStreak: completed.some((h) => h.tab_switch_count === 0),
    approvedRewardsCount: approvedRewardsRes.count ?? 0,
  });

  return NextResponse.json(
    {
      profile: {
        id: student.id,
        student_code: student.student_code,
        full_name: student.full_name,
        nickname: student.nickname ?? "",
        avatar_url: student.avatar_url || DEFAULT_AVATAR_KEY,
        exp_points: student.exp_points,
        classroom_label: student.classroom
          ? `ม.${student.classroom.grade_level}/${student.classroom.room_number}`
          : "-",
        term_label: student.classroom?.term
          ? `${student.classroom.term.semester}/${student.classroom.term.year}`
          : "-",
      },
      level_info: computeLevelInfo(student.exp_points),
      badges,
      history,
    },
    { status: 200, headers: NO_CACHE }
  );
}

export async function PATCH(request: NextRequest) {
  await connection();
  const auth = await getVerifiedStudentSession();
  if (auth.status !== "authenticated") {
    return NextResponse.json(
      { error: "กรุณาเข้าสู่ระบบนักเรียนก่อน", reason: auth.status },
      { status: 401, headers: NO_CACHE }
    );
  }

  if (!hasServiceRoleKey()) {
    return NextResponse.json(
      { error: "ยังไม่ได้ตั้งค่า SUPABASE_SERVICE_ROLE_KEY" },
      { status: 503, headers: NO_CACHE }
    );
  }

  let body: { nickname?: unknown; avatar_url?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "ข้อมูลไม่ถูกต้อง" }, { status: 400 });
  }

  const nickname =
    typeof body.nickname === "string" ? body.nickname.trim() : "";
  const avatarUrl =
    typeof body.avatar_url === "string"
      ? body.avatar_url.trim()
      : DEFAULT_AVATAR_KEY;

  if (nickname.length > 24) {
    return NextResponse.json(
      { error: "ชื่อเล่นต้องมีความยาวไม่เกิน 24 ตัวอักษร" },
      { status: 400, headers: NO_CACHE }
    );
  }

  const isAllowedAvatar =
    AVATAR_PRESET_MAP.has(avatarUrl) || avatarUrl === DEFAULT_AVATAR_KEY;

  if (!isAllowedAvatar) {
    return NextResponse.json(
      { error: "กรุณาเลือกอวตารจากรายการที่ระบบเตรียมไว้" },
      { status: 400, headers: NO_CACHE }
    );
  }

  const db = createServiceRoleClient();
  const { error } = await db
    .from("students")
    .update({
      nickname: nickname || null,
      avatar_url: avatarUrl,
    })
    .eq("id", auth.student.id);

  if (error) {
    return NextResponse.json(
      { error: `อัปเดตโปรไฟล์ไม่สำเร็จ: ${error.message}` },
      { status: 500, headers: NO_CACHE }
    );
  }

  return NextResponse.json(
    {
      ok: true,
      nickname: nickname || "",
      avatar_url: avatarUrl,
    },
    { status: 200, headers: NO_CACHE }
  );
}
