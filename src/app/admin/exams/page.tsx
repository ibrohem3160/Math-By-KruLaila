import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getVerifiedAdmin } from "@/lib/auth/admin";
import { AdminExamsManager } from "@/components/admin/AdminExamsManager";

export const metadata: Metadata = {
  title: "คลังข้อสอบ & Dynamic Math (Admin)",
  description:
    "สร้างชุดข้อสอบ Pre-test / Post-test ผูกตัวชี้วัด สพฐ. รองรับปรนัย เติมคำ Step-by-step รูปกราฟ และสุ่มตัวเลขอัตโนมัติ",
};

async function AdminExamsContent() {
  await connection();
  const admin = await getVerifiedAdmin();
  if (!admin) {
    redirect("/admin/login");
  }

  return (
    <AdminExamsManager adminEmail={admin.email} adminName={admin.fullName} />
  );
}

export default function AdminExamsPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6">
          <div className="h-28 animate-pulse rounded-2xl border border-border bg-surface" />
          <div className="h-80 animate-pulse rounded-2xl border border-border bg-surface" />
        </div>
      }
    >
      <AdminExamsContent />
    </Suspense>
  );
}
