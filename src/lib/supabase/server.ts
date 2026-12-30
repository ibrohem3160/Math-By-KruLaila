import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { requireSupabaseEnv } from "./env";

/**
 * สร้าง Supabase Client สำหรับใช้งานฝั่ง Server
 * (Server Components, Server Actions และ Route Handlers)
 */
export async function createClient() {
  const { url, key } = requireSupabaseEnv();
  const cookieStore = await cookies();

  return createServerClient(url, key, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        } catch {
          // กรณีเรียก setAll จาก Server Component ที่ไม่สามารถเขียน cookie โดยตรงได้
          // src/proxy.ts จะเป็นผู้รีเฟรช session cookie ให้ในทุก request
        }
      },
    },
  });
}
