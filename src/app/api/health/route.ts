import { NextResponse, connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getSupabaseEnv } from "@/lib/supabase/env";

const NO_CACHE_HEADERS = {
  "Cache-Control": "no-store, max-age=0",
};

// PostgREST / Postgres codes indicating the API is reachable,
// while the Sprint 1 schema tables have not been migrated yet.
const SCHEMA_PENDING_CODES = new Set(["PGRST205", "42P01"]);

export async function GET() {
  // บังคับให้ Route Handler ทำงานแบบ dynamic ทุกครั้งเมื่อเปิด cacheComponents ใน Next.js 16
  await connection();

  const startedAt = Date.now();
  const timestamp = new Date().toISOString();
  const env = getSupabaseEnv();

  if (!env) {
    return NextResponse.json(
      {
        ok: false,
        status: "unconfigured",
        message:
          "Supabase environment variables are not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (or NEXT_PUBLIC_SUPABASE_ANON_KEY).",
        timestamp,
        latencyMs: Date.now() - startedAt,
      },
      { status: 503, headers: NO_CACHE_HEADERS }
    );
  }

  try {
    const supabase = await createClient();

    // ยิง HEAD query เบาๆ ไปที่ Supabase เพื่อตรวจสอบการเชื่อมต่อและป้องกันการพักระบบ Free Tier
    const { error } = await supabase
      .from("academic_terms")
      .select("id", { head: true, count: "exact" })
      .limit(1);

    if (!error) {
      return NextResponse.json(
        {
          ok: true,
          status: "ok",
          supabase: {
            connected: true,
            schemaReady: true,
            probe: "academic_terms",
          },
          timestamp,
          latencyMs: Date.now() - startedAt,
        },
        { status: 200, headers: NO_CACHE_HEADERS }
      );
    }

    // ในช่วง Sprint 0 ที่ยังไม่ได้รัน schema.sql ของ Sprint 1
    // ถ้า PostgREST ตอบกลับว่าไม่พบตาราง แสดงว่าต่อถึงโปรเจกต์ Supabase แล้ว
    // จึงยิงตรวจสอบ /auth/v1/health เพิ่มเพื่อยืนยันว่าบริการยังทำงานปกติ
    if (error.code && SCHEMA_PENDING_CODES.has(error.code)) {
      const authHealthRes = await fetch(
        `${env.url.replace(/\/$/, "")}/auth/v1/health`,
        {
          headers: { apikey: env.key },
          cache: "no-store",
        }
      );

      if (authHealthRes.ok) {
        return NextResponse.json(
          {
            ok: true,
            status: "ok",
            supabase: {
              connected: true,
              schemaReady: false,
              probe: "auth_health",
              note: "Supabase is reachable. Core tables will be created in Sprint 1.",
            },
            timestamp,
            latencyMs: Date.now() - startedAt,
          },
          { status: 200, headers: NO_CACHE_HEADERS }
        );
      }
    }

    return NextResponse.json(
      {
        ok: false,
        status: "error",
        supabase: {
          connected: false,
          code: error.code ?? "UNKNOWN",
          message: error.message,
        },
        timestamp,
        latencyMs: Date.now() - startedAt,
      },
      { status: 503, headers: NO_CACHE_HEADERS }
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Unexpected health check failure";

    return NextResponse.json(
      {
        ok: false,
        status: "error",
        supabase: {
          connected: false,
          message,
        },
        timestamp,
        latencyMs: Date.now() - startedAt,
      },
      { status: 503, headers: NO_CACHE_HEADERS }
    );
  }
}
