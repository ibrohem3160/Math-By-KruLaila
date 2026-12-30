import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isAdminEmail } from "@/lib/auth/admin";
import { isSupabaseConfigured } from "@/lib/supabase/env";

function getSafeNextPath(rawNext: string | null): string {
  if (!rawNext || !rawNext.startsWith("/") || rawNext.startsWith("//")) {
    return "/admin/students";
  }
  return rawNext;
}

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const nextPath = getSafeNextPath(searchParams.get("next"));

  if (!isSupabaseConfigured()) {
    return NextResponse.redirect(`${origin}/admin/login?error=config_missing`);
  }

  if (!code) {
    return NextResponse.redirect(`${origin}/admin/login?error=oauth_failed`);
  }

  const supabase = await createClient();
  const { error: exchangeError } =
    await supabase.auth.exchangeCodeForSession(code);

  if (exchangeError) {
    return NextResponse.redirect(`${origin}/admin/login?error=oauth_failed`);
  }

  // ยืนยันตัวตนกับ Auth Server และเช็ก Whitelist เฉพาะอีเมลคุณครูลัยลาเท่านั้น
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user || !isAdminEmail(user.email)) {
    // ดีดออกทันทีหากอีเมลไม่ตรงกับ NEXT_PUBLIC_ADMIN_EMAIL
    await supabase.auth.signOut();
    return NextResponse.redirect(`${origin}/admin/login?error=unauthorized`);
  }

  return NextResponse.redirect(`${origin}${nextPath}`);
}
