import { NextResponse } from "next/server";
import { createClient as createServerSupabaseClient } from "@/lib/supabase/server";
import {
  createServiceRoleClient,
  hasServiceRoleKey,
} from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export interface VerifiedAdmin {
  id: string;
  email: string;
  fullName: string | null;
  avatarUrl: string | null;
}

/**
 * คืนค่ารายการอีเมลคุณครูที่อนุญาตจาก NEXT_PUBLIC_ADMIN_EMAIL
 */
export function getAllowedAdminEmails(): string[] {
  const raw = process.env.NEXT_PUBLIC_ADMIN_EMAIL ?? "";
  return raw
    .split(",")
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
}

/**
 * ตรวจสอบว่าอีเมลตรงกับ Whitelist ใน NEXT_PUBLIC_ADMIN_EMAIL หรือไม่
 */
export function isAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  const allowed = getAllowedAdminEmails();
  if (allowed.length === 0) return false;
  return allowed.includes(email.trim().toLowerCase());
}

/**
 * ตรวจสอบสิทธิ์คุณครูฝั่ง Server โดยยืนยันจาก Supabase Auth (getUser) + Whitelist
 */
export async function getVerifiedAdmin(): Promise<VerifiedAdmin | null> {
  if (!isSupabaseConfigured()) {
    return null;
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user || !user.email) {
    return null;
  }

  if (!isAdminEmail(user.email)) {
    return null;
  }

  const metadata = user.user_metadata as Record<string, unknown> | undefined;
  return {
    id: user.id,
    email: user.email,
    fullName:
      typeof metadata?.full_name === "string"
        ? metadata.full_name
        : typeof metadata?.name === "string"
          ? metadata.name
          : null,
    avatarUrl:
      typeof metadata?.avatar_url === "string" ? metadata.avatar_url : null,
  };
}

/**
 * ใช้สำหรับ API Route ฝั่ง Admin (/api/admin/*)
 * ตรวจสอบสิทธิ์คุณครูก่อนทุกคำขอ และคืน Supabase client สำหรับจัดการข้อมูล
 */
export async function requireAdminApi() {
  if (!isSupabaseConfigured()) {
    return {
      errorResponse: NextResponse.json(
        {
          error:
            "ยังไม่ได้ตั้งค่าการเชื่อมต่อ Supabase ในไฟล์ .env.local กรุณาตั้งค่าก่อนใช้งาน",
        },
        { status: 503 }
      ),
    };
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user || !user.email) {
    return {
      errorResponse: NextResponse.json(
        { error: "กรุณาเข้าสู่ระบบผู้ดูแลก่อนดำเนินการ" },
        { status: 401 }
      ),
    };
  }

  if (!isAdminEmail(user.email)) {
    await supabase.auth.signOut();
    return {
      errorResponse: NextResponse.json(
        { error: "บัญชีอีเมลนี้ไม่ได้รับอนุญาตให้เข้าใช้งานระบบผู้ดูแล" },
        { status: 403 }
      ),
    };
  }

  // ใช้ Service Role บนฝั่ง Server หากตั้งค่าไว้ (ช่วยให้ทำงานได้แม้ยังไม่แก้ admin_email ใน system_settings)
  // หากยังไม่ตั้งค่า Service Role จะใช้ authenticated client ผ่าน RLS ของคุณครู
  const db = hasServiceRoleKey() ? createServiceRoleClient() : supabase;

  return {
    admin: {
      id: user.id,
      email: user.email,
    },
    db,
  };
}
