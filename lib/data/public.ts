import { cache } from "react";
import { publicClient } from "@/lib/supabase/public";
import type { Salon } from "@/lib/types";
import { SALON_COLUMNS } from "./columns";

/** Salon by slug (public data only). Deduplicated per request. */
export const getSalonBySlug = cache(async (slug: string): Promise<Salon | null> => {
  const { data, error } = await publicClient().from("salons").select(SALON_COLUMNS).eq("slug", slug).maybeSingle();
  if (error) throw error;
  return data as Salon | null;
});
