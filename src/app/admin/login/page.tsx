import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminLoginCard } from "@/components/auth/AdminLoginCard";

export const metadata: Metadata = {
  title: "เข้าสู่ระบบคุณครู",
  description: "เข้าสู่ระบบจัดการห้องเรียนสำหรับคุณครูลัยลาด้วย Google Sign-In",
};

export default function AdminLoginPage() {
  return (
    <div className="mx-auto flex min-h-[calc(100vh-11rem)] max-w-6xl items-center justify-center px-4 py-12 sm:px-6">
      <Suspense
        fallback={
          <div className="h-80 w-full max-w-md animate-pulse rounded-2xl border border-border bg-surface" />
        }
      >
        <AdminLoginCard />
      </Suspense>
    </div>
  );
}
