import { NextResponse, connection } from "next/server";
import { getVerifiedStudentSession } from "@/lib/auth/student";
import {
  createServiceRoleClient,
  hasServiceRoleKey,
} from "@/lib/supabase/admin";
import {
  DEFAULT_AVATAR_KEY,
  computeLevelInfo,
  getDisplayNickname,
} from "@/lib/gamification";

const NO_CACHE = { "Cache-Control": "no-store, max-age=0" };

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

  const classroomId = auth.student.classroom?.id;
  if (!classroomId) {
    return NextResponse.json(
      { classroom_label: "-", entries: [] },
      { status: 200, headers: NO_CACHE }
    );
  }

  const db = createServiceRoleClient();
  // PDPA: ห้าม SELECT full_name หรือ student_code ส่งออกไปที่ Leaderboard เด็ดขาด
  const { data, error } = await db
    .from("students")
    .select("id, nickname, avatar_url, exp_points")
    .eq("classroom_id", classroomId)
    .order("exp_points", { ascending: false })
    .order("id", { ascending: true });

  if (error) {
    return NextResponse.json(
      { error: `ไม่สามารถโหลด Leaderboard ได้: ${error.message}` },
      { status: 500, headers: NO_CACHE }
    );
  }

  const entries = (data ?? []).map((row, idx) => {
    const rank = idx + 1;
    const exp = Number(row.exp_points) || 0;
    const levelInfo = computeLevelInfo(exp);
    return {
      rank,
      nickname: getDisplayNickname(row.nickname as string | null, rank),
      has_custom_nickname: Boolean((row.nickname as string | null)?.trim()),
      avatar_url: (row.avatar_url as string | null) || DEFAULT_AVATAR_KEY,
      exp_points: exp,
      level: levelInfo.level,
      level_title: levelInfo.title,
      is_me: row.id === auth.student.id,
    };
  });

  return NextResponse.json(
    {
      classroom_label: auth.student.classroom
        ? `ม.${auth.student.classroom.grade_level}/${auth.student.classroom.room_number}`
        : "-",
      term_label: auth.student.classroom?.term
        ? `${auth.student.classroom.term.semester}/${auth.student.classroom.term.year}`
        : "-",
      my_rank: entries.find((e) => e.is_me)?.rank ?? null,
      entries,
    },
    { status: 200, headers: NO_CACHE }
  );
}
