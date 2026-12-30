import { createBrowserClient } from "@supabase/ssr";
import { requireSupabaseEnv } from "./env";

/**
 * สร้าง Supabase Client สำหรับใช้งานฝั่ง Browser (Client Components)
 * createBrowserClient จัดการ singleton ให้อัตโนมัติ
 */
export function createClient() {
  const { url, key } = requireSupabaseEnv();
  return createBrowserClient(url, key);
}
