import type { Metadata } from "next";
import { OwnerHome } from "@/components/owner/owner-home";
import { OwnerLogin } from "@/components/owner/owner-login";
import { publicEnv } from "@/lib/env";
import { requireOwner } from "@/lib/server/owner";
import { serviceClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Owner console", robots: { index: false, follow: false } };

export default async function OwnerPage() {
  if (!(await requireOwner())) return <OwnerLogin />;

  const { data, error } = await serviceClient()
    .from("salons")
    .select("id, slug, name, is_demo, is_queue_open, logo_url, created_at")
    .order("created_at");
  if (error) throw error;
  return <OwnerHome salons={data} appUrl={publicEnv.appUrl} />;
}
