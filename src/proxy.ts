import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";

export async function proxy(request: NextRequest) {
  return await updateSession(request);
}

export const config = {
  matcher: [
    /*
     * ทำงานกับทุกเส้นทาง ยกเว้นไฟล์ static และรูปภาพ:
     * - _next/static
     * - _next/image
     * - favicon.ico และไฟล์รูปภาพทั่วไป
     */
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
