import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { AlertTriangle, ArrowLeft } from "lucide-react";
import { getVerifiedStudentSession } from "@/lib/auth/student";
import { loadStudentExamState } from "@/lib/exam-server";
import { StudentExamClient } from "@/components/exam/StudentExamClient";

export const metadata: Metadata = {
  title: "ห้องสอบออนไลน์",
  description:
    "ระบบสอบคณิตศาสตร์ออนไลน์พร้อมสุ่มตัวเลขรายบุคคล Auto-save เรียลไทม์ และป้องกันการลอก",
};

async function StudentExamContent({
  params,
}: {
  params: Promise<{ sessionId: string }>;
}) {
  await connection();
  const { sessionId } = await params;

  const session = await getVerifiedStudentSession();
  if (session.status === "session_replaced") {
    redirect("/login?reason=session_replaced");
  }
  if (session.status !== "authenticated") {
    redirect("/login");
  }

  const loaded = await loadStudentExamState(sessionId, session.student);
  if (!loaded.state) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center sm:px-6">
        <div className="rounded-2xl border border-border bg-surface p-8 shadow-xs">
          <AlertTriangle className="mx-auto h-10 w-10 text-amber-500" />
          <h1 className="mt-3 font-heading text-xl font-bold text-foreground">
            {loaded.error ?? "ไม่พบห้องสอบนี้"}
          </h1>
          <div className="mt-6">
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-2 rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-white hover:bg-accent-hover"
            >
              <ArrowLeft className="h-4 w-4" />
              กลับห้องเรียนของฉัน
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <StudentExamClient
      initialState={loaded.state}
      studentName={session.student.full_name}
    />
  );
}

export default function StudentExamPage(props: {
  params: Promise<{ sessionId: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-4xl space-y-6 px-4 py-10 sm:px-6">
          <div className="h-24 animate-pulse rounded-2xl border border-border bg-surface" />
          <div className="h-80 animate-pulse rounded-2xl border border-border bg-surface" />
        </div>
      }
    >
      <StudentExamContent {...props} />
    </Suspense>
  );
}
