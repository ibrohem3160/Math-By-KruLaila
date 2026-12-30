"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Clock,
  Gift,
  Loader2,
  Send,
  XCircle,
} from "lucide-react";

interface RewardItem {
  id: string;
  title: string;
  description: string;
  cost_points: number;
}

interface RedemptionHistory {
  id: string;
  item_id: string;
  item_title: string;
  cost_points: number;
  status: "pending" | "approved" | "rejected";
  note: string | null;
  requested_at: string;
}

interface RewardsPayload {
  exp_points: number;
  pending_reserved_points: number;
  available_points: number;
  items: RewardItem[];
  redemptions: RedemptionHistory[];
}

export function StudentRewardsClient() {
  const [data, setData] = useState<RewardsPayload | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busyItemId, setBusyItemId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const showNotice = useCallback((type: "success" | "error", text: string) => {
    setNotice({ type, text });
  }, []);

  const loadRewards = useCallback(async () => {
    try {
      const res = await fetch("/api/student/rewards", { cache: "no-store" });
      if (!res.ok) return;
      setData((await res.json()) as RewardsPayload);
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/student/rewards", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((payload) => {
        if (!active || !payload) return;
        setData(payload as RewardsPayload);
      })
      .finally(() => {
        if (active) setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleRequestRedemption(item: RewardItem) {
    if (
      !window.confirm(
        `ต้องการส่งคำขอแลก "${item.title}" โดยใช้ ${item.cost_points} EXP หรือไม่?\n(แต้มจะถูกหักจริงเมื่อคุณครูลัยลากดอนุมัติ)`
      )
    ) {
      return;
    }

    setBusyItemId(item.id);
    setNotice(null);
    try {
      const res = await fetch("/api/student/rewards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          item_id: item.id,
          note: notes[item.id]?.trim() || undefined,
        }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        showNotice("error", json.error ?? "ส่งคำขอแลกสิทธิ์ไม่สำเร็จ");
        return;
      }
      setNotes((prev) => ({ ...prev, [item.id]: "" }));
      showNotice(
        "success",
        `ส่งคำขอแลก "${item.title}" เรียบร้อยแล้ว! รอคุณครูลัยลาตรวจสอบและอนุมัติ`
      );
      await loadRewards();
    } finally {
      setBusyItemId(null);
    }
  }

  if (!loaded) {
    return (
      <div className="rounded-2xl border border-border bg-surface p-10 text-center text-sm text-muted">
        <Loader2 className="mx-auto mb-2 h-6 w-6 animate-spin text-accent" />
        กำลังโหลดร้านค้าแลกสิทธิ์...
      </div>
    );
  }

  const available = data?.available_points ?? 0;

  return (
    <div className="space-y-6">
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

      {/* Points Summary */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-border bg-surface p-5 shadow-xs">
          <p className="text-xs text-muted">แต้ม EXP สะสมทั้งหมด</p>
          <p className="mt-1 flex items-center gap-1.5 font-heading text-2xl font-bold text-foreground">
            <Award className="h-5 w-5 text-amber-500" />
            {(data?.exp_points ?? 0).toLocaleString("th-TH")} EXP
          </p>
        </div>
        <div className="rounded-2xl border border-border bg-surface p-5 shadow-xs">
          <p className="text-xs text-muted">แต้มที่รออนุมัติ</p>
          <p className="mt-1 font-heading text-2xl font-bold text-amber-600 dark:text-amber-400">
            {(data?.pending_reserved_points ?? 0).toLocaleString("th-TH")} EXP
          </p>
        </div>
        <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-5 shadow-xs">
          <p className="text-xs font-medium text-emerald-800 dark:text-emerald-300">
            แต้มที่ใช้แลกได้ตอนนี้
          </p>
          <p className="mt-1 font-heading text-2xl font-bold text-emerald-700 dark:text-emerald-300">
            {available.toLocaleString("th-TH")} EXP
          </p>
        </div>
      </div>

      {/* Reward Store Grid */}
      <section className="space-y-4">
        <h2 className="flex items-center gap-2 font-heading text-xl font-bold text-foreground">
          <Gift className="h-5 w-5 text-accent" />
          ร้านค้าแลกสิทธิ์พิเศษ
        </h2>

        {!data || data.items.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-surface p-10 text-center text-sm text-muted">
            ขณะนี้ยังไม่มีรายการของรางวัลที่เปิดให้แลก
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {data.items.map((item) => {
              const canAfford = available >= item.cost_points;
              return (
                <article
                  key={item.id}
                  className="flex flex-col justify-between rounded-2xl border border-border bg-surface p-5 shadow-xs"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-heading text-base font-bold text-foreground">
                        {item.title}
                      </h3>
                      <span className="shrink-0 rounded-full bg-amber-500/15 px-3 py-1 font-mono text-xs font-bold text-amber-800 dark:text-amber-300">
                        {item.cost_points} EXP
                      </span>
                    </div>
                    {item.description ? (
                      <p className="mt-2 text-xs leading-relaxed text-muted">
                        {item.description}
                      </p>
                    ) : null}
                  </div>

                  <div className="mt-4 space-y-2.5 border-t border-border pt-3.5">
                    <input
                      type="text"
                      maxLength={200}
                      value={notes[item.id] ?? ""}
                      onChange={(e) =>
                        setNotes((prev) => ({
                          ...prev,
                          [item.id]: e.target.value,
                        }))
                      }
                      placeholder="หมายเหตุถึงคุณครู (เช่น ใบงานบทที่ 5)"
                      className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs text-foreground focus:border-accent focus:outline-none"
                    />

                    <button
                      type="button"
                      disabled={!canAfford || busyItemId === item.id}
                      onClick={() => void handleRequestRedemption(item)}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                    >
                      {busyItemId === item.id ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Send className="h-4 w-4" />
                      )}
                      {canAfford
                        ? "ส่งคำขอแลกสิทธิ์นี้"
                        : `แต้มไม่พอ (ขาดอีก ${item.cost_points - available} EXP)`}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Own Redemption History */}
      <section className="rounded-2xl border border-border bg-surface p-5 shadow-xs sm:p-6">
        <h2 className="font-heading text-lg font-bold text-foreground">
          ประวัติคำขอแลกสิทธิ์ของคุณ ({data?.redemptions.length ?? 0})
        </h2>

        <div className="mt-4 space-y-2.5">
          {!data || data.redemptions.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted">
              ยังไม่มีประวัติการส่งคำขอแลกสิทธิ์
            </p>
          ) : (
            data.redemptions.map((r) => (
              <div
                key={r.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-background px-4 py-3"
              >
                <div>
                  <p className="text-sm font-semibold text-foreground">
                    {r.item_title}{" "}
                    <span className="font-mono text-xs text-amber-600 dark:text-amber-400">
                      (-{r.cost_points} EXP)
                    </span>
                  </p>
                  {r.note ? (
                    <p className="text-xs text-muted">หมายเหตุ: {r.note}</p>
                  ) : null}
                </div>

                {r.status === "pending" ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-3 py-1 text-xs font-semibold text-amber-800 dark:text-amber-300">
                    <Clock className="h-3.5 w-3.5" />
                    รอครูอนุมัติ
                  </span>
                ) : r.status === "approved" ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    อนุมัติแล้ว
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-red-500/15 px-3 py-1 text-xs font-semibold text-red-700 dark:text-red-300">
                    <XCircle className="h-3.5 w-3.5" />
                    ปฏิเสธแล้ว (ไม่หักแต้ม)
                  </span>
                )}
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
