import { NextResponse, type NextRequest, connection } from "next/server";
import { requireAdminApi } from "@/lib/auth/admin";

const NO_CACHE = { "Cache-Control": "no-store, max-age=0" };

export async function GET() {
  await connection();
  const auth = await requireAdminApi();
  if ("errorResponse" in auth) return auth.errorResponse;

  const [itemsRes, redemptionsRes] = await Promise.all([
    auth.db
      .from("reward_items")
      .select("id, title, description, cost_points, is_active, created_at")
      .order("created_at", { ascending: false }),
    auth.db
      .from("reward_redemptions")
      .select(
        `
        id,
        student_id,
        item_id,
        cost_points,
        status,
        note,
        requested_at,
        resolved_at,
        reward_items ( id, title ),
        students (
          id,
          student_code,
          full_name,
          nickname,
          exp_points,
          classrooms (
            grade_level,
            room_number
          )
        )
      `
      )
      .order("requested_at", { ascending: false }),
  ]);

  if (itemsRes.error || redemptionsRes.error) {
    return NextResponse.json(
      {
        error:
          itemsRes.error?.message ||
          redemptionsRes.error?.message ||
          "โหลดข้อมูลร้านค้ารางวัลไม่สำเร็จ",
      },
      { status: 500, headers: NO_CACHE }
    );
  }

  const redemptions = (redemptionsRes.data ?? []).map((r) => {
    const item = Array.isArray(r.reward_items)
      ? r.reward_items[0]
      : r.reward_items;
    const student = Array.isArray(r.students) ? r.students[0] : r.students;
    const classroom = student
      ? Array.isArray(student.classrooms)
        ? student.classrooms[0]
        : student.classrooms
      : null;

    return {
      id: r.id,
      student_id: r.student_id,
      student_code: student?.student_code ?? "-",
      student_name: student?.full_name ?? "ไม่ทราบชื่อ",
      student_nickname: student?.nickname ?? null,
      student_exp_points: Number(student?.exp_points) || 0,
      classroom_label: classroom
        ? `ม.${classroom.grade_level}/${classroom.room_number}`
        : "-",
      item_id: r.item_id,
      item_title: item?.title ?? "รายการรางวัล",
      cost_points: r.cost_points,
      status: r.status,
      note: r.note,
      requested_at: r.requested_at,
      resolved_at: r.resolved_at,
    };
  });

  return NextResponse.json(
    {
      items: itemsRes.data ?? [],
      redemptions,
    },
    { status: 200, headers: NO_CACHE }
  );
}

export async function POST(request: NextRequest) {
  await connection();
  const auth = await requireAdminApi();
  if ("errorResponse" in auth) return auth.errorResponse;

  let body: {
    title?: unknown;
    description?: unknown;
    cost_points?: unknown;
    is_active?: unknown;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "ข้อมูลไม่ถูกต้อง" }, { status: 400 });
  }

  const title = typeof body.title === "string" ? body.title.trim() : "";
  const description =
    typeof body.description === "string" ? body.description.trim() : "";
  const costPoints = Math.floor(Number(body.cost_points));
  const isActive =
    typeof body.is_active === "boolean" ? body.is_active : true;

  if (!title || !Number.isFinite(costPoints) || costPoints <= 0) {
    return NextResponse.json(
      { error: "กรุณาระบุชื่อรางวัลและจำนวนแต้ม EXP ที่ต้องใช้ (มากกว่า 0)" },
      { status: 400, headers: NO_CACHE }
    );
  }

  const { data, error } = await auth.db
    .from("reward_items")
    .insert({
      title,
      description,
      cost_points: costPoints,
      is_active: isActive,
    })
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ item: data }, { status: 201, headers: NO_CACHE });
}

export async function PATCH(request: NextRequest) {
  await connection();
  const auth = await requireAdminApi();
  if ("errorResponse" in auth) return auth.errorResponse;

  let body: {
    id?: unknown;
    title?: unknown;
    description?: unknown;
    cost_points?: unknown;
    is_active?: unknown;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "ข้อมูลไม่ถูกต้อง" }, { status: 400 });
  }

  const id = typeof body.id === "string" ? body.id.trim() : "";
  if (!id) {
    return NextResponse.json({ error: "กรุณาระบุรหัสรางวัล" }, { status: 400 });
  }

  const updates: Record<string, unknown> = {};
  if (typeof body.title === "string" && body.title.trim()) {
    updates.title = body.title.trim();
  }
  if (typeof body.description === "string") {
    updates.description = body.description.trim();
  }
  if (body.cost_points !== undefined) {
    const cost = Math.floor(Number(body.cost_points));
    if (!Number.isFinite(cost) || cost <= 0) {
      return NextResponse.json(
        { error: "แต้ม EXP ต้องมากกว่า 0" },
        { status: 400 }
      );
    }
    updates.cost_points = cost;
  }
  if (typeof body.is_active === "boolean") {
    updates.is_active = body.is_active;
  }

  const { data, error } = await auth.db
    .from("reward_items")
    .update(updates)
    .eq("id", id)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ item: data }, { status: 200, headers: NO_CACHE });
}

export async function DELETE(request: NextRequest) {
  await connection();
  const auth = await requireAdminApi();
  if ("errorResponse" in auth) return auth.errorResponse;

  const id = request.nextUrl.searchParams.get("id")?.trim();
  if (!id) {
    return NextResponse.json({ error: "กรุณาระบุรหัสรางวัล" }, { status: 400 });
  }

  const { error } = await auth.db.from("reward_items").delete().eq("id", id);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ ok: true }, { status: 200, headers: NO_CACHE });
}
