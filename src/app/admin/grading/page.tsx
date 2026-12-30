import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getVerifiedAdmin } from "@/lib/auth/admin";
import { AdminGradingManager } from "@/components/admin/AdminGradingManager";

export const metadata: Metadata = {
  title: "ศูนย์ตรวจวิธีทำด้วย Gemini AI (Admin)",
  description:
    "ตรวจรูปถ่ายวิธีทำจากสมุดนักเรียน พร้อมผู้ช่วย Gemini AI ตรวจโค้ดมุมกระดาษและร่างคะแนนก่อนครูยืนยัน",
};

async function AdminGradingContent() {
  await connection();
  const admin = await getVerifiedAdmin();
  if (!admin) {
    redirect("/admin/login");
  }

  return (
    <AdminGradingManager
      adminEmail={admin.email}
      adminName={admin.fullName}
    />
  );
}

export default function AdminGradingPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6">
          <div className="h-28 animate-pulse rounded-2xl border border-border bg-surface" />
          <div className="h-80 animate-pulse rounded-2xl border border-border bg-surface" />
        </div>
      }
    >
      <AdminGradingContent />
    </Suspense>
  );
}
