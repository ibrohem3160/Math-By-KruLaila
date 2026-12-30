import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getVerifiedAdmin } from "@/lib/auth/admin";
import { AdminStudentsManager } from "@/components/admin/AdminStudentsManager";

export const metadata: Metadata = {
  title: "จัดการนักเรียน & ปีการศึกษา (Admin)",
  description:
    "จัดการปีการศึกษา ห้องเรียน นำเข้ารายชื่อนักเรียนจาก Excel (.xlsx) และรีเซ็ต PIN สำหรับคุณครูลัยลา",
};

async function AdminStudentsContent() {
  await connection();
  const admin = await getVerifiedAdmin();

  if (!admin) {
    redirect("/admin/login");
  }

  return (
    <AdminStudentsManager
      adminEmail={admin.email}
      adminName={admin.fullName}
    />
  );
}

export default function AdminStudentsPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6">
          <div className="h-28 animate-pulse rounded-2xl border border-border bg-surface" />
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="h-64 animate-pulse rounded-2xl border border-border bg-surface" />
            <div className="h-64 animate-pulse rounded-2xl border border-border bg-surface" />
          </div>
        </div>
      }
    >
      <AdminStudentsContent />
    </Suspense>
  );
}
