import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { publicEnv } from "@/lib/env";

let browserClient: SupabaseClient | undefined;

/**
 * Supabase client with the anon (publishable) key. RLS limits it to reading
 * salons, chairs and tickets, so it is safe in the browser and on the server.
 */
export function publicClient(): SupabaseClient {
  if (typeof window === "undefined") {
    return createClient(publicEnv.supabaseUrl, publicEnv.supabaseAnonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  browserClient ??= createClient(publicEnv.supabaseUrl, publicEnv.supabaseAnonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return browserClient;
}
