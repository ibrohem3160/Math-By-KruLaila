import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getVerifiedAdmin } from "@/lib/auth/admin";
import { AdminReportsManager } from "@/components/admin/AdminReportsManager";

export const metadata: Metadata = {
  title: "รายงาน ปพ.5 & วPA (Admin)",
  description:
    "ส่งออกไฟล์ Excel (.xlsx) ภาษาไทยสมบูรณ์ 2 ชีต: ปพ.5 รายตัวชี้วัด สพฐ. และ วPA เปรียบเทียบ Pre-test vs Post-test",
};

async function AdminReportsContent() {
  await connection();
  const admin = await getVerifiedAdmin();
  if (!admin) {
    redirect("/admin/login");
  }

  return (
    <AdminReportsManager
      adminEmail={admin.email}
      adminName={admin.fullName}
    />
  );
}

export default function AdminReportsPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6">
          <div className="h-28 animate-pulse rounded-2xl border border-border bg-surface" />
          <div className="h-80 animate-pulse rounded-2xl border border-border bg-surface" />
        </div>
      }
    >
      <AdminReportsContent />
    </Suspense>
  );
}
