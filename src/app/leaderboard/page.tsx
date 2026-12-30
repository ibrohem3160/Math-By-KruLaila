import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getVerifiedStudentSession } from "@/lib/auth/student";
import { getCrossGradeLibraryEnabled } from "@/lib/curriculum-server";
import { StudentShellHeader } from "@/components/student/StudentShellHeader";
import { StudentLeaderboardClient } from "@/components/student/StudentLeaderboardClient";

export const metadata: Metadata = {
  title: "Leaderboard รายห้อง",
  description:
    "อันดับคะแนน EXP ประจำห้องเรียน แสดงเฉพาะชื่อเล่นและอวตารตามหลัก PDPA",
};

async function LeaderboardContent() {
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
      <StudentLeaderboardClient />
    </div>
  );
}

export default function LeaderboardPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6">
          <div className="h-32 animate-pulse rounded-2xl border border-border bg-surface" />
          <div className="h-80 animate-pulse rounded-2xl border border-border bg-surface" />
        </div>
      }
    >
      <LeaderboardContent />
    </Suspense>
  );
}
