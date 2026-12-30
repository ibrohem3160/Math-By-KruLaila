"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  Gift,
  Loader2,
  LogOut,
  Plus,
  Trash2,
  XCircle,
} from "lucide-react";
import { AdminSubNav } from "./AdminSubNav";

interface RewardItem {
  id: string;
  title: string;
  description: string;
  cost_points: number;
  is_active: boolean;
}

interface RedemptionRow {
  id: string;
  student_id: string;
  student_code: string;
  student_name: string;
  student_nickname: string | null;
  student_exp_points: number;
  classroom_label: string;
  item_id: string;
  item_title: string;
  cost_points: number;
  status: "pending" | "approved" | "rejected";
  note: string | null;
  requested_at: string;
  resolved_at: string | null;
}

export function AdminRewardsManager({
  adminEmail,
  adminName,
}: {
  adminEmail: string;
  adminName: string | null;
}) {
  const router = useRouter();

  const [items, setItems] = useState<RewardItem[]>([]);
  const [redemptions, setRedemptions] = useState<RedemptionRow[]>([]);
  const [loaded, setLoaded] = useState(false);

  const [newTitle, setNewTitle] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newCost, setNewCost] = useState("50");

  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const showNotice = useCallback((type: "success" | "error", text: string) => {
    setNotice({ type, text });
  }, []);

  const loadData = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/rewards", { cache: "no-store" });
      const data = (await res.json()) as {
        items?: RewardItem[];
        redemptions?: RedemptionRow[];
        error?: string;
      };
      if (!res.ok) {
        showNotice("error", data.error ?? "โหลดข้อมูลร้านค้าไม่สำเร็จ");
        return;
      }
      setItems(data.items ?? []);
      setRedemptions(data.redemptions ?? []);
    } finally {
      setLoaded(true);
    }
  }, [showNotice]);

  useEffect(() => {
    let active = true;
    fetch("/api/admin/rewards", { cache: "no-store" })
      .then((res) => res.json().then((data) => ({ ok: res.ok, data })))
      .then(({ ok, data }) => {
        if (!active) return;
        const payload = data as {
          items?: RewardItem[];
          redemptions?: RedemptionRow[];
          error?: string;
        };
        if (!ok) {
          showNotice("error", payload.error ?? "โหลดข้อมูลร้านค้าไม่สำเร็จ");
          return;
        }
        setItems(payload.items ?? []);
        setRedemptions(payload.redemptions ?? []);
      })
      .finally(() => {
        if (active) setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, [showNotice]);

  async function handleCreateItem(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusyId("create-item");
    setNotice(null);
    try {
      const res = await fetch("/api/admin/rewards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: newTitle.trim(),
          description: newDesc.trim(),
          cost_points: Number(newCost),
          is_active: true,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        showNotice("error", data.error ?? "เพิ่มรายการรางวัลไม่สำเร็จ");
        return;
      }
      setNewTitle("");
      setNewDesc("");
      setNewCost("50");
      showNotice("success", "เพิ่มรายการรางวัลใหม่เรียบร้อยแล้ว");
      await loadData();
    } finally {
      setBusyId(null);
    }
  }

  async function handleToggleActive(item: RewardItem) {
    setBusyId(`toggle-${item.id}`);
    try {
      const res = await fetch("/api/admin/rewards", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: item.id, is_active: !item.is_active }),
      });
      if (!res.ok) {
        showNotice("error", "อัปเดตสถานะไม่สำเร็จ");
        return;
      }
      await loadData();
    } finally {
      setBusyId(null);
    }
  }

  async function handleDeleteItem(item: RewardItem) {
    if (!window.confirm(`ต้องการลบของรางวัล "${item.title}" หรือไม่?`)) return;
    setBusyId(`del-${item.id}`);
    try {
      const res = await fetch(
        `/api/admin/rewards?id=${encodeURIComponent(item.id)}`,
        { method: "DELETE" }
      );
      if (!res.ok) {
        showNotice("error", "ลบรายการรางวัลไม่สำเร็จ");
        return;
      }
      await loadData();
    } finally {
      setBusyId(null);
    }
  }

  async function handleResolveRedemption(
    row: RedemptionRow,
    action: "approve" | "reject"
  ) {
    const confirmMsg =
      action === "approve"
        ? `ยืนยันอนุมัติ "${row.item_title}" ให้ ${row.student_name}?\nระบบจะหัก ${row.cost_points} EXP อัตโนมัติ (ปัจจุบันเด็กมี ${row.student_exp_points} EXP)`
        : `ยืนยันปฏิเสธคำขอของ ${row.student_name}? (ไม่หักแต้ม)`;
    if (!window.confirm(confirmMsg)) return;

    setBusyId(`res-${row.id}`);
    setNotice(null);
    try {
      const res = await fetch("/api/admin/rewards/redemptions", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ redemption_id: row.id, action }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        new_exp_points?: number;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        showNotice("error", data.error ?? "ดำเนินการไม่สำเร็จ");
        return;
      }
      showNotice(
        "success",
        action === "approve"
          ? `อนุมัติคำขอและหักแต้มของ ${row.student_name} เรียบร้อย (แต้มคงเหลือ ${data.new_exp_points ?? "-"} EXP)`
          : `ปฏิเสธคำขอของ ${row.student_name} เรียบร้อยแล้ว`
      );
      await loadData();
    } finally {
      setBusyId(null);
    }
  }

  async function handleAdminLogout() {
    setBusyId("logout");
    try {
      await fetch("/api/auth/admin/logout", { method: "POST" });
    } finally {
      router.replace("/admin/login");
      router.refresh();
    }
  }

  const pendingCount = redemptions.filter((r) => r.status === "pending").length;

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6 sm:py-10">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-surface p-5 shadow-xs sm:p-6">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-3 py-1 text-xs font-semibold text-accent">
            Rewards Store Admin • Sprint 5
          </span>
          <h1 className="mt-2 font-heading text-2xl font-bold text-foreground sm:text-3xl">
            จัดการร้านค้าแลกสิทธิ์ &amp; ศูนย์อนุมัติคำขอ
          </h1>
          <p className="mt-1 text-sm text-muted">
            เข้าสู่ระบบโดย {adminName ? `${adminName} (${adminEmail})` : adminEmail}
          </p>
        </div>

        <button
          type="button"
          onClick={handleAdminLogout}
          disabled={busyId === "logout"}
          className="inline-flex items-center gap-2 rounded-xl border border-border bg-background px-4 py-2.5 text-sm font-semibold text-foreground hover:bg-surface-muted cursor-pointer"
        >
          <LogOut className="h-4 w-4" />
          ออกจากระบบครู
        </button>
      </div>

      <AdminSubNav />

      {notice ? (
        <div
          role="status"
          className={`flex items-start gap-2.5 rounded-xl border p-4 text-sm ${
            notice.type === "success"
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300"
              : "border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-300"
          }`}
        >
          {notice.type === "success" ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          ) : (
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          )}
          <span>{notice.text}</span>
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Manage Reward Items */}
        <section className="rounded-2xl border border-border bg-surface p-5 shadow-xs lg:col-span-5">
          <h2 className="flex items-center gap-2 font-heading text-lg font-bold text-foreground">
            <Gift className="h-5 w-5 text-accent" />
            1. รายการของรางวัล ({items.length})
          </h2>

          <form
            onSubmit={handleCreateItem}
            className="mt-4 space-y-2.5 rounded-xl border border-border bg-background p-3.5"
          >
            <input
              type="text"
              required
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="ชื่อสิทธิ์ เช่น ส่งงานช้าได้ 1 วัน"
              className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-foreground"
            />
            <textarea
              rows={2}
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              placeholder="รายละเอียดเงื่อนไข..."
              className="w-full resize-none rounded-lg border border-border bg-surface px-3 py-2 text-xs text-foreground"
            />
            <div className="flex items-center gap-2">
              <input
                type="number"
                min={1}
                required
                value={newCost}
                onChange={(e) => setNewCost(e.target.value)}
                className="w-28 rounded-lg border border-border bg-surface px-3 py-2 font-mono text-sm font-bold text-foreground"
              />
              <span className="text-xs text-muted">EXP</span>
              <button
                type="submit"
                disabled={busyId === "create-item"}
                className="ml-auto inline-flex items-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-white hover:bg-accent-hover cursor-pointer"
              >
                {busyId === "create-item" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Plus className="h-3.5 w-3.5" />
                )}
                เพิ่มรางวัล
              </button>
            </div>
          </form>

          <div className="mt-4 space-y-2">
            {!loaded ? (
              <p className="text-sm text-muted">กำลังโหลดรายการรางวัล...</p>
            ) : items.length === 0 ? (
              <p className="rounded-xl border border-dashed border-border p-4 text-center text-xs text-muted">
                ยังไม่มีของรางวัล เพิ่มด้านบนหรือรัน{" "}
                <code>supabase/sprint5_rewards_rpc.sql</code>
              </p>
            ) : (
              items.map((item) => (
                <div
                  key={item.id}
                  className="flex items-start justify-between gap-2 rounded-xl border border-border bg-background p-3"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold text-foreground">
                        {item.title}
                      </p>
                      <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-bold text-amber-800 dark:text-amber-300">
                        {item.cost_points} EXP
                      </span>
                    </div>
                    {item.description ? (
                      <p className="mt-0.5 text-xs text-muted">
                        {item.description}
                      </p>
                    ) : null}
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => void handleToggleActive(item)}
                      disabled={busyId === `toggle-${item.id}`}
                      className={`rounded-lg px-2 py-1 text-[11px] font-semibold cursor-pointer ${
                        item.is_active
                          ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                          : "bg-surface-muted text-muted"
                      }`}
                    >
                      {item.is_active ? "เปิด" : "ปิด"}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteItem(item)}
                      disabled={busyId === `del-${item.id}`}
                      className="rounded-lg p-1 text-muted hover:text-red-500 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        {/* Redemption Requests */}
        <section className="rounded-2xl border border-border bg-surface p-5 shadow-xs lg:col-span-7">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-heading text-lg font-bold text-foreground">
              2. คำขอแลกสิทธิ์จากนักเรียน ({pendingCount} รออนุมัติ)
            </h2>
          </div>

          <div className="mt-4 space-y-2.5">
            {!loaded ? (
              <p className="text-sm text-muted">กำลังโหลดคำขอ...</p>
            ) : redemptions.length === 0 ? (
              <p className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted">
                ยังไม่มีคำขอแลกสิทธิ์จากนักเรียน
              </p>
            ) : (
              redemptions.map((row) => (
                <div
                  key={row.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-background p-4"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5 text-xs">
                      <span className="rounded bg-accent-soft px-2 py-0.5 font-semibold text-accent">
                        {row.classroom_label}
                      </span>
                      <span className="font-mono text-muted">
                        {row.student_code}
                      </span>
                      <span className="font-semibold text-foreground">
                        {row.student_name}
                      </span>
                      <span className="text-muted">
                        (คงเหลือ {row.student_exp_points} EXP)
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm font-bold text-foreground">
                      ขอแลก: {row.item_title}{" "}
                      <span className="text-amber-600 dark:text-amber-400">
                        (-{row.cost_points} EXP)
                      </span>
                    </p>
                    {row.note ? (
                      <p className="mt-0.5 text-xs text-muted">
                        หมายเหตุจากนักเรียน: {row.note}
                      </p>
                    ) : null}
                  </div>

                  <div className="flex items-center gap-2">
                    {row.status === "pending" ? (
                      <>
                        <button
                          type="button"
                          disabled={busyId === `res-${row.id}`}
                          onClick={() =>
                            void handleResolveRedemption(row, "approve")
                          }
                          className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          อนุมัติ &amp; หักแต้ม
                        </button>
                        <button
                          type="button"
                          disabled={busyId === `res-${row.id}`}
                          onClick={() =>
                            void handleResolveRedemption(row, "reject")
                          }
                          className="inline-flex items-center gap-1 rounded-xl border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-500/20 dark:text-red-300 cursor-pointer"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          ปฏิเสธ
                        </button>
                      </>
                    ) : row.status === "approved" ? (
                      <span className="rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                        อนุมัติแล้ว
                      </span>
                    ) : (
                      <span className="rounded-full bg-red-500/15 px-3 py-1 text-xs font-semibold text-red-700 dark:text-red-300">
                        ปฏิเสธแล้ว
                      </span>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
