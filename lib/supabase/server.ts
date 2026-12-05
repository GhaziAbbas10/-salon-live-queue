import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { publicEnv } from "@/lib/env";
import { serverEnv } from "@/lib/env.server";

let adminClient: SupabaseClient | undefined;

/** Service-role client. Bypasses RLS: server code only, never send its results unfiltered. */
export function serviceClient(): SupabaseClient {
  adminClient ??= createClient(publicEnv.supabaseUrl, serverEnv.supabaseServiceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return adminClient;
}
