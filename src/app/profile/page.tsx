import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getVerifiedStudentSession } from "@/lib/auth/student";
import { getCrossGradeLibraryEnabled } from "@/lib/curriculum-server";
import { StudentShellHeader } from "@/components/student/StudentShellHeader";
import { StudentProfileClient } from "@/components/student/StudentProfileClient";

export const metadata: Metadata = {
  title: "โปรไฟล์ของฉัน",
  description:
    "ดูประวัติคะแนนย้อนหลัง ตั้งชื่อเล่นและอวตาร แถบ EXP เลเวล และเหรียญตราความสำเร็จ",
};

async function ProfileContent() {
  await connection();
  const session = await getVerifiedStudentSession();

  if (session.status === "session_replaced") {
    redirect("/login?reason=session_replaced");
  }
  if (session.status !== "authenticated") {
    redirect("/login");
  }

  const crossGradeEnabled = await getCrossGradeLibraryEnabled();

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6 sm:py-10">
      <StudentShellHeader
        student={session.student}
        crossGradeLibraryEnabled={crossGradeEnabled}
      />
      <StudentProfileClient />
    </div>
  );
}

export default function StudentProfilePage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6">
          <div className="h-32 animate-pulse rounded-2xl border border-border bg-surface" />
          <div className="h-80 animate-pulse rounded-2xl border border-border bg-surface" />
        </div>
      }
    >
      <ProfileContent />
    </Suspense>
  );
}
