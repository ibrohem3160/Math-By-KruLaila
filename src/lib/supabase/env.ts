export interface SupabaseEnv {
  url: string;
  key: string;
}

/**
 * อ่านค่า URL และ Publishable/Anon Key ของ Supabase จาก Environment Variables
 * รองรับทั้ง NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (แนะนำ) และ NEXT_PUBLIC_SUPABASE_ANON_KEY (legacy)
 */
export function getSupabaseEnv(): SupabaseEnv | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = (
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  )?.trim();

  if (!url || !key) {
    return null;
  }

  return { url, key };
}

export function requireSupabaseEnv(): SupabaseEnv {
  const env = getSupabaseEnv();
  if (!env) {
    throw new Error(
      "Missing Supabase environment variables: set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (or NEXT_PUBLIC_SUPABASE_ANON_KEY) in .env.local."
    );
  }
  return env;
}

export function isSupabaseConfigured(): boolean {
  return getSupabaseEnv() !== null;
}
