import { NextResponse, type NextRequest, connection } from "next/server";
import { requireAdminApi } from "@/lib/auth/admin";
import { computeBestScore } from "@/lib/exam-engine";

const NO_CACHE = { "Cache-Control": "no-store, max-age=0" };

interface StudentRow {
  id: string;
  student_code: string;
  full_name: string;
}

interface SessionJoinedRow {
  id: string;
  exam_id: string;
  classroom_id: string;
  exams:
    | {
        id: string;
        lesson_id: string;
        exam_type: "pre" | "post";
        title: string | null;
        indicator_id: string | null;
        lessons:
          | {
              id: string;
              chapter_no: number;
              title: string;
              subject_id: string;
              subjects:
                | { id: string; code: string; name: string; grade_level: number }
                | Array<{ id: string; code: string; name: string; grade_level: number }>
                | null;
            }
          | Array<{
              id: string;
              chapter_no: number;
              title: string;
              subject_id: string;
              subjects:
                | { id: string; code: string; name: string; grade_level: number }
                | Array<{ id: string; code: string; name: string; grade_level: number }>
                | null;
            }>
          | null;
        obec_indicators:
          | { id: string; indicator_code: string }
          | Array<{ id: string; indicator_code: string }>
          | null;
      }
    | Array<{
        id: string;
        lesson_id: string;
        exam_type: "pre" | "post";
        title: string | null;
        indicator_id: string | null;
        lessons:
          | {
              id: string;
              chapter_no: number;
              title: string;
              subject_id: string;
              subjects:
                | { id: string; code: string; name: string; grade_level: number }
                | Array<{ id: string; code: string; name: string; grade_level: number }>
                | null;
            }
          | Array<{
              id: string;
              chapter_no: number;
              title: string;
              subject_id: string;
              subjects:
                | { id: string; code: string; name: string; grade_level: number }
                | Array<{ id: string; code: string; name: string; grade_level: number }>
                | null;
            }>
          | null;
        obec_indicators:
          | { id: string; indicator_code: string }
          | Array<{ id: string; indicator_code: string }>
          | null;
      }>
    | null;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export async function GET(request: NextRequest) {
  await connection();
  const auth = await requireAdminApi();
  if ("errorResponse" in auth) return auth.errorResponse;

  const classroomId = request.nextUrl.searchParams.get("classroom_id")?.trim();
  const subjectIdFilter = request.nextUrl.searchParams.get("subject_id")?.trim();

  if (!classroomId) {
    return NextResponse.json(
      { error: "กรุณาเลือกห้องเรียนเพื่อสร้างรายงาน" },
      { status: 400, headers: NO_CACHE }
    );
  }

  const [classroomRes, studentsRes, sessionsRes] = await Promise.all([
    auth.db
      .from("classrooms")
      .select(
        `
        id,
        grade_level,
        room_number,
        academic_terms ( id, year, semester )
      `
      )
      .eq("id", classroomId)
      .maybeSingle(),
    auth.db
      .from("students")
      .select("id, student_code, full_name")
      .eq("classroom_id", classroomId)
      .order("student_code", { ascending: true })
      .returns<StudentRow[]>(),
    auth.db
      .from("exam_sessions")
      .select(
        `
        id,
        exam_id,
        classroom_id,
        exams (
          id,
          lesson_id,
          exam_type,
          title,
          indicator_id,
          lessons (
            id,
            chapter_no,
            title,
            subject_id,
            subjects (
              id,
              code,
              name,
              grade_level
            )
          ),
          obec_indicators (
            id,
            indicator_code
          )
        )
      `
      )
      .eq("classroom_id", classroomId)
      .returns<SessionJoinedRow[]>(),
  ]);

  if (!classroomRes.data) {
    return NextResponse.json(
      { error: "ไม่พบห้องเรียนนี้" },
      { status: 404, headers: NO_CACHE }
    );
  }

  const classroom = classroomRes.data;
  const termRaw = Array.isArray(classroom.academic_terms)
    ? classroom.academic_terms[0]
    : classroom.academic_terms;

  const students = studentsRes.data ?? [];
  const rawSessions = sessionsRes.data ?? [];

  // แปลงรายการรอบสอบพร้อมข้อมูลรายวิชา บทเรียน และตัวชี้วัด สพฐ.
  const subjectsMap = new Map<string, { id: string; code: string; name: string }>();
  const normalizedSessions: Array<{
    session_id: string;
    exam_id: string;
    exam_type: "pre" | "post";
    exam_title: string;
    lesson_id: string;
    chapter_no: number;
    lesson_title: string;
    subject_id: string;
    subject_code: string;
    indicator_code: string;
  }> = [];

  for (const s of rawSessions) {
    const exam = Array.isArray(s.exams) ? s.exams[0] : s.exams;
    if (!exam) continue;
    const lesson = Array.isArray(exam.lessons) ? exam.lessons[0] : exam.lessons;
    const subject = lesson
      ? Array.isArray(lesson.subjects)
        ? lesson.subjects[0]
        : lesson.subjects
      : null;
    const indicator = Array.isArray(exam.obec_indicators)
      ? exam.obec_indicators[0]
      : exam.obec_indicators;

    if (subject) {
      subjectsMap.set(subject.id, {
        id: subject.id,
        code: subject.code,
        name: subject.name,
      });
    }

    if (subjectIdFilter && subject?.id !== subjectIdFilter) {
      continue;
    }

    normalizedSessions.push({
      session_id: s.id,
      exam_id: exam.id,
      exam_type: exam.exam_type,
      exam_title:
        exam.title ||
        (exam.exam_type === "post" ? "Post-test" : "Pre-test"),
      lesson_id: exam.lesson_id,
      chapter_no: lesson?.chapter_no ?? 0,
      lesson_title: lesson?.title ?? "-",
      subject_id: subject?.id ?? "",
      subject_code: subject?.code ?? "-",
      indicator_code: indicator?.indicator_code || "ไม่ระบุตัวชี้วัด",
    });
  }

  // เรียงตามบทเรียน -> Pre ก่อน Post
  normalizedSessions.sort((a, b) => {
    if (a.chapter_no !== b.chapter_no) return a.chapter_no - b.chapter_no;
    if (a.exam_type !== b.exam_type) return a.exam_type === "pre" ? -1 : 1;
    return a.exam_title.localeCompare(b.exam_title, "th");
  });

  const examIds = Array.from(new Set(normalizedSessions.map((s) => s.exam_id)));
  const sessionIds = normalizedSessions.map((s) => s.session_id);

  // ดึงคะแนนเต็มจากตาราง questions และประวัติการสอบจาก exam_attempts
  const [questionsRes, attemptsRes] = await Promise.all([
    examIds.length > 0
      ? auth.db
          .from("questions")
          .select("exam_id, points")
          .in("exam_id", examIds)
      : Promise.resolve({ data: [] as Array<{ exam_id: string; points: number | string }> }),
    sessionIds.length > 0
      ? auth.db
          .from("exam_attempts")
          .select("session_id, student_id, status, total_score")
          .in("session_id", sessionIds)
      : Promise.resolve({
          data: [] as Array<{
            session_id: string;
            student_id: string;
            status: string;
            total_score: number | string;
          }>,
        }),
  ]);

  const maxPointsByExam = new Map<string, number>();
  for (const q of questionsRes.data ?? []) {
    const prev = maxPointsByExam.get(q.exam_id) ?? 0;
    maxPointsByExam.set(q.exam_id, round2(prev + (Number(q.points) || 0)));
  }

  // จัดกลุ่ม attempts ตาม session_id + student_id
  const attemptsMap = new Map<
    string,
    Array<{ status: string; total_score: number | string }>
  >();
  for (const a of attemptsRes.data ?? []) {
    const key = `${a.session_id}:${a.student_id}`;
    const list = attemptsMap.get(key) ?? [];
    list.push({ status: a.status, total_score: a.total_score });
    attemptsMap.set(key, list);
  }

  // --------------------------------------------------------------------------
  // SHEET 1: ปพ.5 (แยกคอลัมน์ตามรหัสตัวชี้วัด สพฐ. + รวมคะแนนเก็บ)
  // --------------------------------------------------------------------------
  const columns = normalizedSessions.map((s) => {
    const maxPts = maxPointsByExam.get(s.exam_id) ?? 0;
    const typeLabel = s.exam_type === "post" ? "Post" : "Pre";
    return {
      session_id: s.session_id,
      exam_id: s.exam_id,
      exam_type: s.exam_type,
      indicator_code: s.indicator_code,
      label: `[${typeLabel}] ${s.indicator_code} (${s.exam_title})`,
      max_points: maxPts,
      lesson_id: s.lesson_id,
      lesson_title: s.lesson_title,
      chapter_no: s.chapter_no,
    };
  });

  // นับคะแนนเก็บใน ปพ.5 โดยใช้ทุกชุดที่สอบ (หากต้องการเน้นเฉพาะ Post ก็ดูได้ชัดจาก label)
  const paphor5MaxTotal = round2(
    columns.reduce((sum, col) => sum + col.max_points, 0)
  );

  const paphor5Rows = students.map((student, index) => {
    const scores: Record<string, number | null> = {};
    let totalEarned = 0;

    for (const col of columns) {
      const list = attemptsMap.get(`${col.session_id}:${student.id}`) ?? [];
      const completed = list.filter(
        (a) => a.status === "submitted" || a.status === "graded"
      );
      if (completed.length > 0) {
        const best = round2(computeBestScore(completed));
        scores[col.session_id] = best;
        totalEarned = round2(totalEarned + best);
      } else {
        scores[col.session_id] = null;
      }
    }

    return {
      no: index + 1,
      student_id: student.id,
      student_code: student.student_code,
      full_name: student.full_name,
      scores,
      total_score: totalEarned,
      max_total_score: paphor5MaxTotal,
    };
  });

  // --------------------------------------------------------------------------
  // SHEET 2: วPA เปรียบเทียบ (Pre-test vs Post-test รายคน + ค่าเฉลี่ย/ร้อยละทั้งห้อง)
  // --------------------------------------------------------------------------
  const preSessions = normalizedSessions.filter((s) => s.exam_type === "pre");
  const postSessions = normalizedSessions.filter((s) => s.exam_type === "post");

  const preMaxTotal = round2(
    preSessions.reduce((sum, s) => sum + (maxPointsByExam.get(s.exam_id) ?? 0), 0)
  );
  const postMaxTotal = round2(
    postSessions.reduce(
      (sum, s) => sum + (maxPointsByExam.get(s.exam_id) ?? 0),
      0
    )
  );

  const vpaRows = students.map((student, index) => {
    let preScore = 0;
    let hasPre = false;
    for (const s of preSessions) {
      const list = attemptsMap.get(`${s.session_id}:${student.id}`) ?? [];
      const completed = list.filter(
        (a) => a.status === "submitted" || a.status === "graded"
      );
      if (completed.length > 0) {
        hasPre = true;
        preScore = round2(preScore + computeBestScore(completed));
      }
    }

    let postScore = 0;
    let hasPost = false;
    for (const s of postSessions) {
      const list = attemptsMap.get(`${s.session_id}:${student.id}`) ?? [];
      const completed = list.filter(
        (a) => a.status === "submitted" || a.status === "graded"
      );
      if (completed.length > 0) {
        hasPost = true;
        postScore = round2(postScore + computeBestScore(completed));
      }
    }

    const growth = hasPre && hasPost ? round2(postScore - preScore) : null;
    const prePct =
      hasPre && preMaxTotal > 0 ? round2((preScore / preMaxTotal) * 100) : null;
    const postPct =
      hasPost && postMaxTotal > 0
        ? round2((postScore / postMaxTotal) * 100)
        : null;
    const growthPct =
      prePct !== null && postPct !== null ? round2(postPct - prePct) : null;

    return {
      no: index + 1,
      student_code: student.student_code,
      full_name: student.full_name,
      pre_score: hasPre ? preScore : null,
      pre_max: preMaxTotal,
      pre_percent: prePct,
      post_score: hasPost ? postScore : null,
      post_max: postMaxTotal,
      post_percent: postPct,
      growth,
      growth_percent: growthPct,
    };
  });

  // คำนวณแถวสรุปค่าเฉลี่ยและร้อยละทั้งห้อง
  const preTaken = vpaRows.filter((r) => r.pre_score !== null);
  const postTaken = vpaRows.filter((r) => r.post_score !== null);
  const bothTaken = vpaRows.filter((r) => r.growth !== null);

  const avgPre =
    preTaken.length > 0
      ? round2(
          preTaken.reduce((s, r) => s + (r.pre_score ?? 0), 0) / preTaken.length
        )
      : 0;
  const avgPost =
    postTaken.length > 0
      ? round2(
          postTaken.reduce((s, r) => s + (r.post_score ?? 0), 0) /
            postTaken.length
        )
      : 0;
  const avgGrowth =
    bothTaken.length > 0
      ? round2(
          bothTaken.reduce((s, r) => s + (r.growth ?? 0), 0) / bothTaken.length
        )
      : 0;
  const avgPrePct = preMaxTotal > 0 ? round2((avgPre / preMaxTotal) * 100) : 0;
  const avgPostPct =
    postMaxTotal > 0 ? round2((avgPost / postMaxTotal) * 100) : 0;
  const avgGrowthPct = round2(avgPostPct - avgPrePct);

  return NextResponse.json(
    {
      meta: {
        classroom_id: classroom.id,
        classroom_label: `ม.${classroom.grade_level}/${classroom.room_number}`,
        term_label: termRaw ? `${termRaw.semester}/${termRaw.year}` : "-",
        student_count: students.length,
        subjects: Array.from(subjectsMap.values()),
      },
      paphor5: {
        columns,
        max_total: paphor5MaxTotal,
        rows: paphor5Rows,
      },
      vpa: {
        pre_max: preMaxTotal,
        post_max: postMaxTotal,
        rows: vpaRows,
        summary: {
          pre_count: preTaken.length,
          post_count: postTaken.length,
          both_count: bothTaken.length,
          avg_pre: avgPre,
          avg_pre_percent: avgPrePct,
          avg_post: avgPost,
          avg_post_percent: avgPostPct,
          avg_growth: avgGrowth,
          avg_growth_percent: avgGrowthPct,
        },
      },
    },
    { status: 200, headers: NO_CACHE }
  );
}
