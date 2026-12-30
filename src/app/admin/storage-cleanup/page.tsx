import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getVerifiedAdmin } from "@/lib/auth/admin";
import { AdminStorageCleanupManager } from "@/components/admin/AdminStorageCleanupManager";

export const metadata: Metadata = {
  title: "จัดการพื้นที่ Storage (Admin)",
  description:
    "ตรวจสอบขนาดพื้นที่ Supabase Storage แยกตามปีการศึกษา/ห้อง และล้างไฟล์รูปเก่าหลังปิดเทอมโดยยังคงคะแนนสอบไว้ครบ",
};

async function AdminStorageCleanupContent() {
  await connection();
  const admin = await getVerifiedAdmin();
  if (!admin) {
    redirect("/admin/login");
  }

  return (
    <AdminStorageCleanupManager
      adminEmail={admin.email}
      adminName={admin.fullName}
    />
  );
}

export default function AdminStorageCleanupPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6">
          <div className="h-28 animate-pulse rounded-2xl border border-border bg-surface" />
          <div className="h-72 animate-pulse rounded-2xl border border-border bg-surface" />
        </div>
      }
    >
      <AdminStorageCleanupContent />
    </Suspense>
  );
}
