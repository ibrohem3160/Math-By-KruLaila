import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getVerifiedAdmin } from "@/lib/auth/admin";
import { AdminRewardsManager } from "@/components/admin/AdminRewardsManager";

export const metadata: Metadata = {
  title: "จัดการร้านค้าแลกสิทธิ์ (Admin)",
  description:
    "จัดการของรางวัลและอนุมัติ/ปฏิเสธคำขอแลกสิทธิ์ของนักเรียน พร้อมหัก EXP แบบ Atomic Transaction",
};

async function AdminRewardsContent() {
  await connection();
  const admin = await getVerifiedAdmin();
  if (!admin) {
    redirect("/admin/login");
  }

  return (
    <AdminRewardsManager
      adminEmail={admin.email}
      adminName={admin.fullName}
    />
  );
}

export default function AdminRewardsPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6">
          <div className="h-28 animate-pulse rounded-2xl border border-border bg-surface" />
          <div className="h-80 animate-pulse rounded-2xl border border-border bg-surface" />
        </div>
      }
    >
      <AdminRewardsContent />
    </Suspense>
  );
}
