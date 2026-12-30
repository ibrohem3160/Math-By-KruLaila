"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  HardDrive,
  Loader2,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { formatBytes } from "@/lib/image-compress";
import { AdminSubNav } from "./AdminSubNav";

interface StorageGroup {
  prefix: string;
  term_id: string;
  term_label: string;
  classroom_id: string;
  classroom_label: string;
  exam_id: string;
  exam_title: string;
  file_count: number;
  total_bytes: number;
}

interface StorageSummary {
  bucket: string;
  quota_bytes: number;
  used_bytes: number;
  total_files: number;
  db_linked_photos: number;
  groups: StorageGroup[];
}

export function AdminStorageCleanupManager({
  adminEmail,
  adminName,
}: {
  adminEmail: string;
  adminName: string | null;
}) {
  const router = useRouter();
  const [summary, setSummary] = useState<StorageSummary | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [busyPrefix, setBusyPrefix] = useState<string | null>(null);
  const [notice, setNotice] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const showNotice = useCallback((type: "success" | "error", text: string) => {
    setNotice({ type, text });
  }, []);

  const loadSummary = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/storage-cleanup", {
        cache: "no-store",
      });
      const data = (await res.json()) as StorageSummary & { error?: string };
      if (!res.ok) {
        showNotice("error", data.error ?? "โหลดข้อมูลพื้นที่ Storage ไม่สำเร็จ");
        return;
      }
      setSummary(data);
    } catch {
      showNotice("error", "ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้");
    } finally {
      setLoaded(true);
    }
  }, [showNotice]);

  useEffect(() => {
    let active = true;
    fetch("/api/admin/storage-cleanup", { cache: "no-store" })
      .then((res) => res.json().then((data) => ({ ok: res.ok, data })))
      .then(({ ok, data }) => {
        if (!active) return;
        const payload = data as StorageSummary & { error?: string };
        if (!ok) {
          showNotice("error", payload.error ?? "โหลดข้อมูลพื้นที่ Storage ไม่สำเร็จ");
          return;
        }
        setSummary(payload);
      })
      .catch(() => {
        if (active) showNotice("error", "ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้");
      })
      .finally(() => {
        if (active) setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, [showNotice]);

  const termTotals = useMemo(() => {
    const map = new Map<
      string,
      { term_id: string; term_label: string; file_count: number; total_bytes: number }
    >();
    for (const g of summary?.groups ?? []) {
      const existing = map.get(g.term_id);
      if (existing) {
        existing.file_count += g.file_count;
        existing.total_bytes += g.total_bytes;
      } else {
        map.set(g.term_id, {
          term_id: g.term_id,
          term_label: g.term_label,
          file_count: g.file_count,
          total_bytes: g.total_bytes,
        });
      }
    }
    return Array.from(map.values());
  }, [summary]);

  async function handleCleanupPrefix(prefix: string, label: string, fileCount: number) {
    const confirmed = window.confirm(
      `ยืนยันการล้างไฟล์รูปเก่า "${label}" จำนวน ${fileCount} ไฟล์ หรือไม่?\n\nระบบจะลบเฉพาะไฟล์รูปใน Supabase Storage เท่านั้น ส่วนคะแนนสอบและคอมเมนต์ใน PostgreSQL จะยังคงอยู่ครบถ้วน 100%`
    );
    if (!confirmed) return;

    setBusyPrefix(prefix);
    setNotice(null);

    try {
      const res = await fetch("/api/admin/storage-cleanup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prefix }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        deleted_files?: number;
        freed_bytes?: number;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        showNotice("error", data.error ?? "ล้างไฟล์รูปไม่สำเร็จ");
        return;
      }
      showNotice(
        "success",
        `ล้างไฟล์รูป "${label}" สำเร็จ ${data.deleted_files ?? 0} ไฟล์ (คืนพื้นที่ ${formatBytes(data.freed_bytes ?? 0)}) — คะแนนในฐานข้อมูลยังคงอยู่ครบถ้วน`
      );
      await loadSummary();
    } finally {
      setBusyPrefix(null);
    }
  }

  async function handleAdminLogout() {
    setBusyPrefix("logout");
    try {
      await fetch("/api/auth/admin/logout", { method: "POST" });
    } finally {
      router.replace("/admin/login");
      router.refresh();
    }
  }

  const usedBytes = summary?.used_bytes ?? 0;
  const quotaBytes = summary?.quota_bytes ?? 1024 * 1024 * 1024;
  const usedPercent = Math.min(100, (usedBytes / quotaBytes) * 100);
  const remainingBytes = Math.max(0, quotaBytes - usedBytes);
  const estimatedRemainingPhotos = Math.floor(remainingBytes / (150 * 1024));

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6 sm:py-10">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-surface p-5 shadow-xs sm:p-6">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-3 py-1 text-xs font-semibold text-accent">
            Storage Cleanup • Sprint 4
          </span>
          <h1 className="mt-2 font-heading text-2xl font-bold text-foreground sm:text-3xl">
            จัดการพื้นที่รูปถ่ายสมุดวิธีทำ (Supabase Storage)
          </h1>
          <p className="mt-1 text-sm text-muted">
            เข้าสู่ระบบโดย {adminName ? `${adminName} (${adminEmail})` : adminEmail}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void loadSummary()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-4 py-2.5 text-sm font-medium text-foreground hover:bg-surface-muted cursor-pointer"
          >
            <RefreshCw className="h-4 w-4" />
            คำนวณพื้นที่ใหม่
          </button>
          <button
            type="button"
            onClick={handleAdminLogout}
            disabled={busyPrefix === "logout"}
            className="inline-flex items-center gap-2 rounded-xl border border-border bg-background px-4 py-2.5 text-sm font-semibold text-foreground hover:bg-surface-muted cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
            ออก
          </button>
        </div>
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

      {/* Safety Note */}
      <div className="flex items-start gap-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-900 dark:text-emerald-200">
        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0" />
        <div>
          <p className="font-semibold">ปลอดภัย 100% — ล้างรูปแล้วคะแนนไม่หาย</p>
          <p className="mt-0.5 text-xs opacity-90">
            การกดปุ่ม &quot;ล้างไฟล์รูปเก่า&quot; จะลบเฉพาะไฟล์ภาพ JPEG ใน bucket{" "}
            <code className="rounded bg-surface/60 px-1 py-0.5 font-mono">
              student-work
            </code>{" "}
            เท่านั้น คะแนนสอบ (`final_score`, `total_score`) และคอมเมนต์ในฐานข้อมูล PostgreSQL จะยังคงอยู่ครบทุกปีการศึกษา
          </p>
        </div>
      </div>

      {/* Quota Meter Card */}
      <section className="rounded-2xl border border-border bg-surface p-6 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <HardDrive className="h-5 w-5 text-accent" />
            <h2 className="font-heading text-lg font-bold text-foreground">
              พื้นที่ใช้งานโควต้าฟรี (Supabase Free Tier: 1 GB)
            </h2>
          </div>
          <span className="font-mono text-sm font-bold text-foreground">
            {formatBytes(usedBytes)} / 1.00 GB ({usedPercent.toFixed(1)}%)
          </span>
        </div>

        <div className="h-3.5 w-full overflow-hidden rounded-full bg-surface-muted">
          <div
            className={`h-full rounded-full transition-all ${
              usedPercent >= 85
                ? "bg-red-500"
                : usedPercent >= 60
                  ? "bg-amber-500"
                  : "bg-accent"
            }`}
            style={{ width: `${Math.max(usedPercent, usedBytes > 0 ? 1 : 0)}%` }}
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-border bg-background p-3.5">
            <p className="text-xs text-muted">จำนวนรูปทั้งหมดใน Storage</p>
            <p className="mt-1 font-heading text-2xl font-bold text-foreground">
              {(summary?.total_files ?? 0).toLocaleString("th-TH")} ไฟล์
            </p>
          </div>
          <div className="rounded-xl border border-border bg-background p-3.5">
            <p className="text-xs text-muted">พื้นที่คงเหลือ</p>
            <p className="mt-1 font-heading text-2xl font-bold text-emerald-600 dark:text-emerald-400">
              {formatBytes(remainingBytes)}
            </p>
          </div>
          <div className="rounded-xl border border-border bg-background p-3.5">
            <p className="text-xs text-muted">ประมาณการเก็บได้เพิ่ม (@150 KB/รูป)</p>
            <p className="mt-1 font-heading text-2xl font-bold text-accent">
              ~{estimatedRemainingPhotos.toLocaleString("th-TH")} รูป
            </p>
          </div>
        </div>
      </section>

      {/* Term Quick Cleanup */}
      {termTotals.length > 0 ? (
        <section className="rounded-2xl border border-border bg-surface p-5 shadow-xs space-y-3">
          <h2 className="font-heading text-base font-bold text-foreground">
            ล้างไฟล์รูปทั้งหมดรายภาคเรียน (สำหรับหลังปิดเทอม)
          </h2>
          <div className="flex flex-wrap gap-3">
            {termTotals.map((t) => (
              <button
                key={t.term_id}
                type="button"
                disabled={busyPrefix !== null}
                onClick={() =>
                  void handleCleanupPrefix(
                    t.term_id,
                    `ทั้งภาคเรียน ${t.term_label}`,
                    t.file_count
                  )
                }
                className="inline-flex items-center gap-2 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-2.5 text-xs font-semibold text-red-700 hover:bg-red-500/20 dark:text-red-300 disabled:opacity-50 cursor-pointer"
              >
                {busyPrefix === t.term_id ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Trash2 className="h-3.5 w-3.5" />
                )}
                ล้างทั้งเทอม {t.term_label} ({t.file_count} รูป •{" "}
                {formatBytes(t.total_bytes)})
              </button>
            ))}
          </div>
        </section>
      ) : null}

      {/* Detailed Folder Table */}
      <section className="rounded-2xl border border-border bg-surface p-5 shadow-xs sm:p-6">
        <h2 className="font-heading text-lg font-bold text-foreground">
          รายละเอียดพื้นที่แยกตามปีการศึกษา / ห้องเรียน / ชุดข้อสอบ
        </h2>

        <div className="mt-4 overflow-x-auto rounded-xl border border-border">
          {!loaded ? (
            <div className="p-8 text-center text-sm text-muted">
              <Loader2 className="mx-auto mb-2 h-6 w-6 animate-spin text-accent" />
              กำลังสแกนพื้นที่ bucket student-work...
            </div>
          ) : !summary || summary.groups.length === 0 ? (
            <div className="p-8 text-center text-sm text-muted">
              ยังไม่มีไฟล์รูปถ่ายวิธีทำใน Supabase Storage (ใช้พื้นที่ 0 B)
            </div>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="bg-surface-muted text-xs font-semibold uppercase tracking-wide text-muted">
                <tr>
                  <th className="px-4 py-3">เทอม/ปี</th>
                  <th className="px-4 py-3">ห้องเรียน</th>
                  <th className="px-4 py-3">ชุดข้อสอบ</th>
                  <th className="px-4 py-3">จำนวนไฟล์</th>
                  <th className="px-4 py-3">ขนาดที่ใช้</th>
                  <th className="px-4 py-3 text-right">จัดการพื้นที่</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border bg-surface">
                {summary.groups.map((group) => (
                  <tr key={group.prefix}>
                    <td className="px-4 py-3 font-medium text-foreground">
                      {group.term_label}
                    </td>
                    <td className="px-4 py-3 font-semibold text-accent">
                      {group.classroom_label}
                    </td>
                    <td className="px-4 py-3 text-foreground">
                      {group.exam_title}
                    </td>
                    <td className="px-4 py-3 font-mono text-foreground">
                      {group.file_count} ไฟล์
                    </td>
                    <td className="px-4 py-3 font-mono font-semibold text-foreground">
                      {formatBytes(group.total_bytes)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        disabled={busyPrefix !== null}
                        onClick={() =>
                          void handleCleanupPrefix(
                            group.prefix,
                            `${group.term_label} • ${group.classroom_label} • ${group.exam_title}`,
                            group.file_count
                          )
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-500/20 dark:text-red-300 disabled:opacity-50 cursor-pointer"
                      >
                        {busyPrefix === group.prefix ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="h-3.5 w-3.5" />
                        )}
                        ล้างไฟล์รูปเก่า
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </div>
  );
}
