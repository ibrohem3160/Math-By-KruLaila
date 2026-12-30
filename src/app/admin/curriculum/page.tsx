import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getVerifiedAdmin } from "@/lib/auth/admin";
import { AdminCurriculumManager } from "@/components/admin/AdminCurriculumManager";

export const metadata: Metadata = {
  title: "จัดการหลักสูตร & ตัวชี้วัด สพฐ. (Admin)",
  description:
    "จัดการรายวิชา ม.1–ม.6 ผูกตัวชี้วัด สพฐ. เพิ่มวิดีโอ YouTube, Interactive Checkpoints, Desmos, Drive, NotebookLM และ Gemini Gem",
};

async function AdminCurriculumContent() {
  await connection();
  const admin = await getVerifiedAdmin();

  if (!admin) {
    redirect("/admin/login");
  }

  return (
    <AdminCurriculumManager
      adminEmail={admin.email}
      adminName={admin.fullName}
    />
  );
}

export default function AdminCurriculumPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6">
          <div className="h-28 animate-pulse rounded-2xl border border-border bg-surface" />
          <div className="h-72 animate-pulse rounded-2xl border border-border bg-surface" />
        </div>
      }
    >
      <AdminCurriculumContent />
    </Suspense>
  );
}
