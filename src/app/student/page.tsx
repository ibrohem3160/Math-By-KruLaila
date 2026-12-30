import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getVerifiedStudentSession } from "@/lib/auth/student";
import { StudentPortalClient } from "@/components/student/StudentPortalClient";

export const metadata: Metadata = {
  title: "ห้องเรียนของฉัน",
  description: "พื้นที่เรียนคณิตศาสตร์ออนไลน์สำหรับนักเรียน คณิตศาสตร์ Byครูลัยลา",
};

async function StudentPortalContent() {
  await connection();
  const session = await getVerifiedStudentSession();

  if (session.status === "session_replaced") {
    redirect("/login?reason=session_replaced");
  }

  if (session.status !== "authenticated") {
    redirect("/login");
  }

  return <StudentPortalClient student={session.student} />;
}

export default function StudentPortalPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
          <div className="h-48 animate-pulse rounded-2xl border border-border bg-surface" />
        </div>
      }
    >
      <StudentPortalContent />
    </Suspense>
  );
}
