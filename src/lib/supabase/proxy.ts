import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getSupabaseEnv } from "./env";
import { isAdminEmail } from "@/lib/auth/admin";

/**
 * รีเฟรช Supabase Auth session cookie ในทุก request ผ่าน Next.js 16 Proxy
 * และป้องกันเส้นทาง /admin/* (ยกเว้น /admin/login) ให้เข้าถึงได้เฉพาะอีเมล Whitelist
 */
export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  });

  const pathname = request.nextUrl.pathname;
  const isProtectedAdminRoute =
    pathname.startsWith("/admin") && pathname !== "/admin/login";

  const env = getSupabaseEnv();
  if (!env) {
    if (isProtectedAdminRoute) {
      const url = request.nextUrl.clone();
      url.pathname = "/admin/login";
      url.searchParams.set("error", "config_missing");
      return NextResponse.redirect(url);
    }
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

  // เรียก getClaims() เพื่อยืนยันลายเซ็น JWT และรีเฟรชโทเคนอัตโนมัติ
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;

  if (isProtectedAdminRoute) {
    const email = typeof claims?.email === "string" ? claims.email : null;
    if (!email) {
      const url = request.nextUrl.clone();
      url.pathname = "/admin/login";
      return NextResponse.redirect(url);
    }

    if (!isAdminEmail(email)) {
      const url = request.nextUrl.clone();
      url.pathname = "/admin/login";
      url.searchParams.set("error", "unauthorized");
      return NextResponse.redirect(url);
    }
  }

  return supabaseResponse;
}
