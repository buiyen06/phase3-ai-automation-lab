import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * Create a server-only Supabase admin client using SUPABASE_SERVICE_ROLE_KEY.
 * Never import this module from Client Components.
 */
export function getSupabaseAdminClient(): SupabaseClient {
  // Read dynamically at runtime so isolated mock servers or environment overrides work even after build.
  const publicUrlKey = "NEXT_PUBLIC_" + "SUPABASE_URL";
  const supabaseUrl = (process.env.SUPABASE_URL || process.env[publicUrlKey])?.trim();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error(
      "Thiếu cấu hình biến môi trường Supabase ở máy chủ (NEXT_PUBLIC_SUPABASE_URL hoặc SUPABASE_SERVICE_ROLE_KEY)."
    );
  }

  return createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}
