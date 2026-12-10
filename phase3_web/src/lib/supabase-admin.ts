import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const clientCache = new Map<string, SupabaseClient>();

/**
 * Create (or reuse per warm worker) a server-only Supabase admin client
 * using SUPABASE_SERVICE_ROLE_KEY. Never import from Client Components.
 */
export function getSupabaseAdminClient(): SupabaseClient {
  const publicUrlKey = "NEXT_PUBLIC_" + "SUPABASE_URL";
  const supabaseUrl = (process.env.SUPABASE_URL || process.env[publicUrlKey])?.trim();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error(
      "Thiếu cấu hình biến môi trường Supabase ở máy chủ (NEXT_PUBLIC_SUPABASE_URL hoặc SUPABASE_SERVICE_ROLE_KEY)."
    );
  }

  const cacheKey = `${supabaseUrl}\n${serviceRoleKey}`;
  const cached = clientCache.get(cacheKey);
  if (cached) {
    return cached;
  }

  if (clientCache.size >= 8) {
    clientCache.clear();
  }
  const client = createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
  clientCache.set(cacheKey, client);
  return client;
}
