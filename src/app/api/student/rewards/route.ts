import { NextResponse, type NextRequest, connection } from "next/server";
import { getVerifiedStudentSession } from "@/lib/auth/student";
import {
  createServiceRoleClient,
  hasServiceRoleKey,
} from "@/lib/supabase/admin";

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

  const db = createServiceRoleClient();
  const [itemsRes, redemptionsRes] = await Promise.all([
    db
      .from("reward_items")
      .select("id, title, description, cost_points, is_active")
      .eq("is_active", true)
      .order("cost_points", { ascending: true }),
    db
      .from("reward_redemptions")
      .select(
        `
        id,
        item_id,
        cost_points,
        status,
        note,
        requested_at,
        resolved_at,
        reward_items ( id, title, description )
      `
      )
      .eq("student_id", auth.student.id)
      .order("requested_at", { ascending: false }),
  ]);

  const redemptions = (redemptionsRes.data ?? []).map((r) => {
    const item = Array.isArray(r.reward_items)
      ? r.reward_items[0]
      : r.reward_items;
    return {
      id: r.id,
      item_id: r.item_id,
      item_title: item?.title ?? "รายการรางวัล",
      cost_points: r.cost_points,
      status: r.status,
      note: r.note,
      requested_at: r.requested_at,
      resolved_at: r.resolved_at,
    };
  });

  // แต้มที่ถูกกันไว้ระหว่างรอครูอนุมัติ
  const pendingReservedPoints = redemptions
    .filter((r) => r.status === "pending")
    .reduce((sum, r) => sum + (Number(r.cost_points) || 0), 0);

  return NextResponse.json(
    {
      exp_points: auth.student.exp_points,
      pending_reserved_points: pendingReservedPoints,
      available_points: Math.max(
        0,
        auth.student.exp_points - pendingReservedPoints
      ),
      items: itemsRes.data ?? [],
      redemptions,
    },
    { status: 200, headers: NO_CACHE }
  );
}

export async function POST(request: NextRequest) {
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

  let body: { item_id?: unknown; note?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "ข้อมูลไม่ถูกต้อง" }, { status: 400 });
  }

  const itemId = typeof body.item_id === "string" ? body.item_id.trim() : "";
  const note =
    typeof body.note === "string" ? body.note.trim().slice(0, 200) : null;

  if (!itemId) {
    return NextResponse.json(
      { error: "กรุณาเลือกรายการรางวัลที่ต้องการแลก" },
      { status: 400, headers: NO_CACHE }
    );
  }

  const db = createServiceRoleClient();
  const [itemRes, pendingRes] = await Promise.all([
    db
      .from("reward_items")
      .select("id, title, cost_points, is_active")
      .eq("id", itemId)
      .eq("is_active", true)
      .maybeSingle(),
    db
      .from("reward_redemptions")
      .select("cost_points")
      .eq("student_id", auth.student.id)
      .eq("status", "pending"),
  ]);

  if (!itemRes.data) {
    return NextResponse.json(
      { error: "ไม่พบรายการรางวัลนี้ หรือปิดให้แลกแล้ว" },
      { status: 404, headers: NO_CACHE }
    );
  }

  const reserved = (pendingRes.data ?? []).reduce(
    (sum, r) => sum + (Number(r.cost_points) || 0),
    0
  );
  const available = Math.max(0, auth.student.exp_points - reserved);

  if (available < itemRes.data.cost_points) {
    return NextResponse.json(
      {
        error: `แต้ม EXP คงเหลือไม่เพียงพอ (ใช้ได้ ${available} EXP ต้องใช้ ${itemRes.data.cost_points} EXP)`,
      },
      { status: 400, headers: NO_CACHE }
    );
  }

  const { data: created, error } = await db
    .from("reward_redemptions")
    .insert({
      student_id: auth.student.id,
      item_id: itemRes.data.id,
      cost_points: itemRes.data.cost_points,
      status: "pending",
      note: note || null,
    })
    .select("*")
    .single();

  if (error) {
    return NextResponse.json(
      { error: `ส่งคำขอแลกสิทธิ์ไม่สำเร็จ: ${error.message}` },
      { status: 500, headers: NO_CACHE }
    );
  }

  return NextResponse.json(
    { ok: true, redemption: created },
    { status: 201, headers: NO_CACHE }
  );
}
