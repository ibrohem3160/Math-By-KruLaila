import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getSupabaseEnv } from "./env";

/**
 * รีเฟรช Supabase Auth session cookie ในทุก request ผ่าน Next.js 16 Proxy
 * ใช้ supabase.auth.getClaims() เพื่อยืนยันลายเซ็น JWT อย่างปลอดภัย
 */
export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  });

  const env = getSupabaseEnv();
  if (!env) {
    return supabaseResponse;
  }

  const supabase = createServerClient(env.url, env.key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => {
          request.cookies.set(name, value);
        });
        supabaseResponse = NextResponse.next({
          request,
        });
        cookiesToSet.forEach(({ name, value, options }) => {
          supabaseResponse.cookies.set(name, value, options);
        });
        if (headers) {
          Object.entries(headers).forEach(([key, value]) => {
            supabaseResponse.headers.set(key, value);
          });
        }
      },
    },
  });

  // เรียก getClaims() เพื่อให้ @supabase/ssr รีเฟรชโทเคนอัตโนมัติเมื่อจำเป็น
  await supabase.auth.getClaims();

  return supabaseResponse;
}
