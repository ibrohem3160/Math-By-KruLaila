import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getVerifiedAdmin } from "@/lib/auth/admin";
import { AdminExamControlManager } from "@/components/admin/AdminExamControlManager";

export const metadata: Metadata = {
  title: "ห้องควบคุมการสอบ Realtime (Admin)",
  description:
    "เปิด-ปิดห้องสอบรายห้อง สุ่มรหัส 4 หลัก ติดตามสถานะและจำนวนสลับหน้าจอแบบสด และเปิดเฉลยทั้งห้องด้วย Supabase Realtime",
};

async function AdminExamControlContent() {
  await connection();
  const admin = await getVerifiedAdmin();
  if (!admin) {
    redirect("/admin/login");
  }

  return (
    <AdminExamControlManager
      adminEmail={admin.email}
      adminName={admin.fullName}
    />
  );
}

export default function AdminExamControlPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6">
          <div className="h-28 animate-pulse rounded-2xl border border-border bg-surface" />
          <div className="h-80 animate-pulse rounded-2xl border border-border bg-surface" />
        </div>
      }
    >
      <AdminExamControlContent />
    </Suspense>
  );
}
