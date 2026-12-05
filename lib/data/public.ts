import { cache } from "react";
import { publicClient } from "@/lib/supabase/public";
import type { Chair, Salon } from "@/lib/types";

export const SALON_COLUMNS =
  "id, slug, name, address, timezone, token_prefix, avg_service_minutes, notify_when_ahead, no_show_grace_minutes, is_queue_open, max_queue, default_language, theme, logo_url, wa_template_soon, wa_template_turn, is_demo, created_at";

/** Salon by slug (public data only). Deduplicated per request. */
export const getSalonBySlug = cache(async (slug: string): Promise<Salon | null> => {
  const { data, error } = await publicClient().from("salons").select(SALON_COLUMNS).eq("slug", slug).maybeSingle();
  if (error) throw error;
  return data as Salon | null;
});

export async function getChairs(salonId: string): Promise<Chair[]> {
  const { data, error } = await publicClient()
    .from("chairs")
    .select("id, salon_id, label, sort_order, is_active")
    .eq("salon_id", salonId)
    .order("sort_order");
  if (error) throw error;
  return data as Chair[];
}
