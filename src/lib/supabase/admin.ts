import { createClient } from "@supabase/supabase-js";

/**
 * ตรวจสอบว่าตั้งค่า SUPABASE_SERVICE_ROLE_KEY ไว้บนฝั่ง Server แล้วหรือไม่
 * (ห้ามใส่ NEXT_PUBLIC_ นำหน้า และห้ามเรียกใช้จาก Client Component)
 */
export function hasServiceRoleKey(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() &&
      process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  );
}

/**
 * สร้าง Supabase Client สิทธิ์ Service Role สำหรับใช้งานเฉพาะฝั่ง Server
 * ใช้ในระบบ Student Auth (รหัสนักเรียน + PIN + active_session_token) และ Admin API
 */
export function createServiceRoleClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  if (!url || !serviceRoleKey) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in server environment."
    );
  }

  return createClient(url, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
