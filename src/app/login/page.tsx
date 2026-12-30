import type { Metadata } from "next";
import { Suspense } from "react";
import { StudentLoginForm } from "@/components/auth/StudentLoginForm";

export const metadata: Metadata = {
  title: "เข้าสู่ระบบนักเรียน",
  description:
    "เข้าสู่ระบบเรียนคณิตศาสตร์ออนไลน์ด้วยรหัสนักเรียนและรหัส PIN (Single Active Session)",
};

export default function StudentLoginPage() {
  return (
    <div className="mx-auto flex min-h-[calc(100vh-11rem)] max-w-6xl items-center justify-center px-4 py-12 sm:px-6">
      <Suspense
        fallback={
          <div className="h-96 w-full max-w-md animate-pulse rounded-2xl border border-border bg-surface" />
        }
      >
        <StudentLoginForm />
      </Suspense>
    </div>
  );
}
