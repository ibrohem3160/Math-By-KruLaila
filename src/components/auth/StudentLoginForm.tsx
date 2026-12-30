"use client";

import { useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  AlertTriangle,
  GraduationCap,
  KeyRound,
  Loader2,
  LogIn,
  ShieldAlert,
  UserRound,
} from "lucide-react";

export function StudentLoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const reason = searchParams.get("reason");

  const [studentCode, setStudentCode] = useState("");
  const [pin, setPin] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const response = await fetch("/api/auth/student/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          student_code: studentCode.trim(),
          pin: pin.trim(),
        }),
      });

      const data = (await response.json()) as { ok?: boolean; error?: string };

      if (!response.ok || !data.ok) {
        setError(data.error ?? "ไม่สามารถเข้าสู่ระบบได้ กรุณาตรวจสอบข้อมูลอีกครั้ง");
        setLoading(false);
        return;
      }

      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ กรุณาลองใหม่อีกครั้ง");
      setLoading(false);
    }
  }

  return (
    <div className="w-full max-w-md rounded-2xl border border-border bg-surface p-6 shadow-sm sm:p-8">
      <div className="flex flex-col items-center text-center">
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-accent-soft text-accent">
          <GraduationCap className="h-6 w-6" aria-hidden="true" />
        </span>
        <h1 className="mt-4 font-heading text-2xl font-bold text-foreground">
          เข้าสู่ระบบนักเรียน
        </h1>
        <p className="mt-1.5 text-sm text-muted">
          ใช้รหัสนักเรียนและรหัส PIN ที่ได้รับจากคุณครูลัยลา
        </p>
      </div>

      {reason === "session_replaced" ? (
        <div
          role="alert"
          className="mt-5 flex items-start gap-2.5 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3.5 text-sm text-amber-800 dark:text-amber-300"
        >
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            บัญชีของคุณมีการเข้าสู่ระบบจากอุปกรณ์อื่น ระบบจึงออกจากระบบบนเครื่องนี้โดยอัตโนมัติ
            (ล็อกสิทธิ์ 1 เครื่องต่อ 1 คน)
          </span>
        </div>
      ) : null}

      {error ? (
        <div
          role="alert"
          className="mt-5 flex items-start gap-2.5 rounded-xl border border-red-500/30 bg-red-500/10 p-3.5 text-sm text-red-700 dark:text-red-300"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      ) : null}

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        <div>
          <label
            htmlFor="student-code"
            className="mb-1.5 block text-sm font-medium text-foreground"
          >
            รหัสนักเรียน
          </label>
          <div className="relative">
            <UserRound
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted"
              aria-hidden="true"
            />
            <input
              id="student-code"
              name="student_code"
              type="text"
              inputMode="numeric"
              autoComplete="username"
              required
              value={studentCode}
              onChange={(e) => setStudentCode(e.target.value)}
              placeholder="เช่น 69001"
              className="w-full rounded-xl border border-border bg-background py-2.5 pr-4 pl-10 text-sm text-foreground focus:border-accent focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="student-pin"
            className="mb-1.5 block text-sm font-medium text-foreground"
          >
            รหัส PIN
          </label>
          <div className="relative">
            <KeyRound
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted"
              aria-hidden="true"
            />
            <input
              id="student-pin"
              name="pin"
              type="password"
              inputMode="numeric"
              autoComplete="current-password"
              required
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              placeholder="กรอกรหัส PIN (ค่าเริ่มต้น เช่น 1234)"
              className="w-full rounded-xl border border-border bg-background py-2.5 pr-4 pl-10 text-sm text-foreground focus:border-accent focus:outline-none"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-accent px-4 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
        >
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              กำลังตรวจสอบข้อมูล...
            </>
          ) : (
            <>
              <LogIn className="h-4 w-4" aria-hidden="true" />
              เข้าสู่ห้องเรียนของฉัน
            </>
          )}
        </button>
      </form>

      <div className="mt-5 rounded-xl border border-border bg-background p-3 text-xs text-muted">
        หากลืมรหัส PIN กรุณาแจ้งคุณครูลัยลาเพื่อรีเซ็ต PIN ให้ในหน้าจัดการนักเรียน
      </div>

      <div className="mt-5 border-t border-border pt-4 text-center">
        <Link
          href="/admin/login"
          className="text-sm font-medium text-muted transition-colors hover:text-accent"
        >
          สำหรับคุณครู: เข้าสู่ระบบผู้ดูแล (Google Sign-In)
        </Link>
      </div>
    </div>
  );
}
