import { NextResponse, type NextRequest, connection } from "next/server";
import { requireAdminApi } from "@/lib/auth/admin";

const NO_CACHE = { "Cache-Control": "no-store, max-age=0" };

export async function PATCH(request: NextRequest) {
  await connection();
  const auth = await requireAdminApi();
  if ("errorResponse" in auth) return auth.errorResponse;

  let body: { redemption_id?: unknown; action?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "ข้อมูลไม่ถูกต้อง" }, { status: 400 });
  }

  const redemptionId =
    typeof body.redemption_id === "string" ? body.redemption_id.trim() : "";
  const action =
    body.action === "approve" || body.action === "reject" ? body.action : null;

  if (!redemptionId || !action) {
    return NextResponse.json(
      { error: "กรุณาระบุ redemption_id และ action (approve / reject)" },
      { status: 400, headers: NO_CACHE }
    );
  }

  if (action === "reject") {
    const { data, error } = await auth.db
      .from("reward_redemptions")
      .update({ status: "rejected", resolved_at: new Date().toISOString() })
      .eq("id", redemptionId)
      .eq("status", "pending")
      .select("id, status")
      .maybeSingle();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    if (!data) {
      return NextResponse.json(
        { error: "ไม่พบคำขอนี้หรือดำเนินการไปแล้ว" },
        { status: 409, headers: NO_CACHE }
      );
    }

    return NextResponse.json(
      { ok: true, status: "rejected" },
      { status: 200, headers: NO_CACHE }
    );
  }

  // action === "approve" -> เรียก Atomic Transaction RPC ก่อน (ป้องกัน Race Condition & แต้มติดลบ)
  const { data: rpcResult, error: rpcError } = await auth.db.rpc(
    "approve_reward_redemption",
    { p_redemption_id: redemptionId }
  );

  if (!rpcError && rpcResult && typeof rpcResult === "object") {
    const parsed = rpcResult as {
      ok?: boolean;
      error?: string;
      new_exp_points?: number;
      deducted_points?: number;
    };
    if (!parsed.ok) {
      return NextResponse.json(
        { error: parsed.error ?? "ไม่สามารถอนุมัติคำขอได้" },
        { status: 400, headers: NO_CACHE }
      );
    }
    return NextResponse.json(
      {
        ok: true,
        status: "approved",
        new_exp_points: parsed.new_exp_points,
        deducted_points: parsed.deducted_points,
      },
      { status: 200, headers: NO_CACHE }
    );
  }

  // Fallback กรณียังไม่ได้รันไฟล์ supabase/sprint5_rewards_rpc.sql
  // ใช้ conditional UPDATE เพื่อกันแต้มติดลบในระดับฐานข้อมูล
  const { data: redemption } = await auth.db
    .from("reward_redemptions")
    .select("id, student_id, cost_points, status")
    .eq("id", redemptionId)
    .maybeSingle();

  if (!redemption || redemption.status !== "pending") {
    return NextResponse.json(
      { error: "ไม่พบคำขอนี้หรือดำเนินการไปแล้ว" },
      { status: 409, headers: NO_CACHE }
    );
  }

  const { data: student } = await auth.db
    .from("students")
    .select("id, exp_points")
    .eq("id", redemption.student_id)
    .maybeSingle();

  if (!student) {
    return NextResponse.json({ error: "ไม่พบข้อมูลนักเรียน" }, { status: 404 });
  }

  const currentExp = Number(student.exp_points) || 0;
  const cost = Number(redemption.cost_points) || 0;

  if (currentExp < cost) {
    return NextResponse.json(
      {
        error: `แต้ม EXP ของนักเรียนไม่เพียงพอ (คงเหลือ ${currentExp} ต้องใช้ ${cost})`,
      },
      { status: 400, headers: NO_CACHE }
    );
  }

  const nextExp = currentExp - cost;

  const { data: deductedStudent, error: deductError } = await auth.db
    .from("students")
    .update({ exp_points: nextExp })
    .eq("id", student.id)
    .gte("exp_points", cost)
    .select("exp_points")
    .maybeSingle();

  if (deductError || !deductedStudent) {
    return NextResponse.json(
      { error: "ไม่สามารถหักแต้มได้ (แต้มอาจถูกใช้งานไปแล้ว)" },
      { status: 409, headers: NO_CACHE }
    );
  }

  const { error: approveError } = await auth.db
    .from("reward_redemptions")
    .update({ status: "approved", resolved_at: new Date().toISOString() })
    .eq("id", redemptionId)
    .eq("status", "pending");

  if (approveError) {
    // Rollback แต้มคืนหากอัปเดตสถานะไม่สำเร็จ
    await auth.db
      .from("students")
      .update({ exp_points: currentExp })
      .eq("id", student.id);
    return NextResponse.json(
      { error: `อนุมัติไม่สำเร็จ: ${approveError.message}` },
      { status: 500, headers: NO_CACHE }
    );
  }

  return NextResponse.json(
    {
      ok: true,
      status: "approved",
      new_exp_points: Number(deductedStudent.exp_points),
      deducted_points: cost,
    },
    { status: 200, headers: NO_CACHE }
  );
}
