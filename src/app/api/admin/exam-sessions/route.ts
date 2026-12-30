import { NextResponse, type NextRequest, connection } from "next/server";
import { requireAdminApi } from "@/lib/auth/admin";
import {
  computeBestScore,
  generateFourDigitRoomCode,
} from "@/lib/exam-engine";

const NO_CACHE = { "Cache-Control": "no-store, max-age=0" };

interface StudentRosterRow {
  id: string;
  student_code: string;
  full_name: string;
  nickname: string | null;
}

interface AttemptMonitorRow {
  id: string;
  session_id: string;
  student_id: string;
  attempt_no: number;
  paper_code: string | null;
  tab_switch_count: number;
  tab_away_sec: number;
  status: string;
  total_score: number | string;
  started_at: string;
  submitted_at: string | null;
}

export async function GET(request: NextRequest) {
  await connection();
  const auth = await requireAdminApi();
  if ("errorResponse" in auth) return auth.errorResponse;

  const sessionId = request.nextUrl.searchParams.get("session_id")?.trim();

  // หากระบุ session_id ให้ดึงรายชื่อนักเรียนทั้งห้องพร้อมสถานะการสอบล่าสุดและสถิติสลับแท็บ
  if (sessionId) {
    const { data: sessionRow, error: sessionErr } = await auth.db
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
        closed_at,
        created_at,
        exams (
          id,
          exam_type,
          title,
          time_limit_min,
          max_attempts,
          questions_count
        ),
        classrooms (
          id,
          grade_level,
          room_number
        )
      `
      )
      .eq("id", sessionId)
      .maybeSingle();

    if (sessionErr || !sessionRow) {
      return NextResponse.json(
        { error: "ไม่พบห้องสอบนี้" },
        { status: 404, headers: NO_CACHE }
      );
    }

    const [{ data: students }, { data: attempts }] = await Promise.all([
      auth.db
        .from("students")
        .select("id, student_code, full_name, nickname")
        .eq("classroom_id", sessionRow.classroom_id)
        .order("student_code", { ascending: true })
        .returns<StudentRosterRow[]>(),
      auth.db
        .from("exam_attempts")
        .select("*")
        .eq("session_id", sessionId)
        .order("attempt_no", { ascending: true })
        .returns<AttemptMonitorRow[]>(),
    ]);

    const attemptsByStudent = new Map<string, AttemptMonitorRow[]>();
    for (const att of attempts ?? []) {
      const list = attemptsByStudent.get(att.student_id) ?? [];
      list.push(att);
      attemptsByStudent.set(att.student_id, list);
    }

    const monitorRows = (students ?? []).map((student) => {
      const stuAttempts = attemptsByStudent.get(student.id) ?? [];
      const latest = stuAttempts[stuAttempts.length - 1] ?? null;
      const totalTabSwitches = stuAttempts.reduce(
        (sum, a) => sum + (a.tab_switch_count || 0),
        0
      );
      const totalTabAwaySec = stuAttempts.reduce(
        (sum, a) => sum + (a.tab_away_sec || 0),
        0
      );

      return {
        student_id: student.id,
        student_code: student.student_code,
        full_name: student.full_name,
        nickname: student.nickname,
        status: latest ? latest.status : "not_started",
        latest_attempt_no: latest ? latest.attempt_no : 0,
        attempts_count: stuAttempts.length,
        best_score: computeBestScore(stuAttempts),
        attempts: stuAttempts.map((a) => ({
          id: a.id,
          attempt_no: a.attempt_no,
          status: a.status,
          total_score: Number(a.total_score) || 0,
          tab_switch_count: a.tab_switch_count,
          tab_away_sec: a.tab_away_sec,
          started_at: a.started_at,
          submitted_at: a.submitted_at,
        })),
        tab_switch_count: totalTabSwitches,
        tab_away_sec: totalTabAwaySec,
      };
    });

    return NextResponse.json(
      {
        session: sessionRow,
        monitor: monitorRows,
        server_now: new Date().toISOString(),
      },
      { status: 200, headers: NO_CACHE }
    );
  }

  // ดึงรายการห้องสอบทั้งหมด
  const { data, error } = await auth.db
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
      closed_at,
      created_at,
      exams (
        id,
        exam_type,
        title,
        time_limit_min,
        max_attempts,
        questions_count,
        lessons (
          id,
          chapter_no,
          title
        )
      ),
      classrooms (
        id,
        grade_level,
        room_number,
        academic_terms (
          year,
          semester
        )
      )
    `
    )
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json(
      { error: `ไม่สามารถดึงรายการห้องสอบได้: ${error.message}` },
      { status: 500, headers: NO_CACHE }
    );
  }

  return NextResponse.json(
    { sessions: data ?? [] },
    { status: 200, headers: NO_CACHE }
  );
}

export async function POST(request: NextRequest) {
  await connection();
  const auth = await requireAdminApi();
  if ("errorResponse" in auth) return auth.errorResponse;

  let body: {
    exam_id?: unknown;
    classroom_id?: unknown;
    is_open?: unknown;
    room_code_4digit?: unknown;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "ข้อมูลไม่ถูกต้อง" }, { status: 400 });
  }

  const examId = typeof body.exam_id === "string" ? body.exam_id.trim() : "";
  const classroomId =
    typeof body.classroom_id === "string" ? body.classroom_id.trim() : "";
  const isOpen = Boolean(body.is_open);
  const customCode =
    typeof body.room_code_4digit === "string" &&
    /^[0-9]{4}$/.test(body.room_code_4digit.trim())
      ? body.room_code_4digit.trim()
      : generateFourDigitRoomCode();

  if (!examId || !classroomId) {
    return NextResponse.json(
      { error: "กรุณาเลือกชุดข้อสอบและห้องเรียน" },
      { status: 400 }
    );
  }

  const { data, error } = await auth.db
    .from("exam_sessions")
    .insert({
      exam_id: examId,
      classroom_id: classroomId,
      room_code_4digit: customCode,
      is_open: isOpen,
      reveal_answers: false,
      opened_at: isOpen ? new Date().toISOString() : null,
    })
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ session: data }, { status: 201, headers: NO_CACHE });
}

export async function PATCH(request: NextRequest) {
  await connection();
  const auth = await requireAdminApi();
  if ("errorResponse" in auth) return auth.errorResponse;

  let body: {
    id?: unknown;
    is_open?: unknown;
    reveal_answers?: unknown;
    regenerate_code?: unknown;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "ข้อมูลไม่ถูกต้อง" }, { status: 400 });
  }

  const id = typeof body.id === "string" ? body.id.trim() : "";
  if (!id) {
    return NextResponse.json(
      { error: "กรุณาระบุรหัสห้องสอบ" },
      { status: 400 }
    );
  }

  const updates: Record<string, unknown> = {};
  if (typeof body.is_open === "boolean") {
    updates.is_open = body.is_open;
    if (body.is_open) {
      updates.opened_at = new Date().toISOString();
      updates.closed_at = null;
    } else {
      updates.closed_at = new Date().toISOString();
    }
  }
  if (typeof body.reveal_answers === "boolean") {
    updates.reveal_answers = body.reveal_answers;
  }
  if (body.regenerate_code === true) {
    updates.room_code_4digit = generateFourDigitRoomCode();
  }

  const { data, error } = await auth.db
    .from("exam_sessions")
    .update(updates)
    .eq("id", id)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ session: data }, { status: 200, headers: NO_CACHE });
}

export async function DELETE(request: NextRequest) {
  await connection();
  const auth = await requireAdminApi();
  if ("errorResponse" in auth) return auth.errorResponse;

  const id = request.nextUrl.searchParams.get("id")?.trim();
  if (!id) {
    return NextResponse.json(
      { error: "กรุณาระบุรหัสห้องสอบที่ต้องการลบ" },
      { status: 400 }
    );
  }

  const { error } = await auth.db.from("exam_sessions").delete().eq("id", id);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ ok: true }, { status: 200, headers: NO_CACHE });
}
