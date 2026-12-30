"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { AlertTriangle, ShieldCheck, ArrowRight, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

const ERROR_MESSAGES: Record<string, string> = {
  unauthorized:
    "บัญชี Google นี้ไม่ได้รับอนุญาตให้เข้าใช้งานระบบผู้ดูแล (อนุญาตเฉพาะอีเมลคุณครูลัยลาตาม Whitelist เท่านั้น)",
  oauth_failed:
    "ไม่สามารถยืนยันตัวตนผ่าน Google ได้ กรุณาลองเข้าสู่ระบบใหม่อีกครั้ง",
  config_missing:
    "ยังไม่ได้ตั้งค่าตัวแปรสภาพแวดล้อม Supabase หรือ NEXT_PUBLIC_ADMIN_EMAIL ในไฟล์ .env.local",
};

export function AdminLoginCard() {
  const searchParams = useSearchParams();
  const errorKey = searchParams.get("error");
  const [loading, setLoading] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const errorMessage =
    localError ?? (errorKey ? ERROR_MESSAGES[errorKey] ?? "เกิดข้อผิดพลาดในการเข้าสู่ระบบ" : null);

  async function handleGoogleLogin() {
    setLoading(true);
    setLocalError(null);

    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/auth/callback?next=/admin/students`,
          queryParams: {
            prompt: "select_account",
          },
        },
      });

      if (error) {
        setLocalError(error.message);
        setLoading(false);
      }
    } catch (err) {
      setLocalError(
        err instanceof Error
          ? err.message
          : "ยังไม่ได้ตั้งค่า Supabase ในไฟล์ .env.local"
      );
      setLoading(false);
    }
  }

  return (
    <div className="w-full max-w-md rounded-2xl border border-border bg-surface p-6 shadow-sm sm:p-8">
      <div className="flex flex-col items-center text-center">
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-accent-soft text-accent">
          <ShieldCheck className="h-6 w-6" aria-hidden="true" />
        </span>
        <h1 className="mt-4 font-heading text-2xl font-bold text-foreground">
          เข้าสู่ระบบสำหรับคุณครู
        </h1>
        <p className="mt-1.5 text-sm text-muted">
          Teacher Admin Panel • คณิตศาสตร์ Byครูลัยลา
        </p>
      </div>

      {errorMessage ? (
        <div
          role="alert"
          className="mt-5 flex items-start gap-2.5 rounded-xl border border-red-500/30 bg-red-500/10 p-3.5 text-sm text-red-700 dark:text-red-300"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{errorMessage}</span>
        </div>
      ) : null}

      <div className="mt-6 space-y-4">
        <button
          type="button"
          onClick={handleGoogleLogin}
          disabled={loading}
          className="flex w-full items-center justify-center gap-3 rounded-xl bg-accent px-4 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
        >
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              กำลังเชื่อมต่อ Google Sign-In...
            </>
          ) : (
            <>
              <svg
                className="h-5 w-5"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path
                  fill="currentColor"
                  d="M21.35 11.1h-9.18v2.98h5.27c-.23 1.48-1.74 4.35-5.27 4.35-3.17 0-5.76-2.62-5.76-5.85s2.59-5.85 5.76-5.85c1.81 0 3.02.77 3.71 1.43l2.53-2.44C16.79 4.2 14.69 3.3 12.17 3.3 7.12 3.3 3 7.42 3 12.58s4.12 9.28 9.17 9.28c5.29 0 8.8-3.72 8.8-8.95 0-.6-.06-1.06-.15-1.51z"
                />
              </svg>
              เข้าสู่ระบบด้วย Google (คุณครูลัยลา)
            </>
          )}
        </button>

        <div className="rounded-xl border border-border bg-background p-3.5 text-xs leading-relaxed text-muted">
          <p className="font-semibold text-foreground">ระบบป้องกันสิทธิ์ Whitelist</p>
          <p className="mt-1">
            ระบบจะตรวจสอบอีเมลจาก Google เทียบกับ{" "}
            <code className="rounded bg-surface-muted px-1 py-0.5 font-mono text-[11px] text-foreground">
              NEXT_PUBLIC_ADMIN_EMAIL
            </code>{" "}
            หากไม่ตรงจะถูกออกจากระบบทันทีโดยอัตโนมัติ
          </p>
        </div>
      </div>

      <div className="mt-6 border-t border-border pt-4 text-center">
        <Link
          href="/login"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-accent hover:underline"
        >
          สำหรับนักเรียน: เข้าสู่ระบบด้วยรหัสนักเรียน + PIN
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}
