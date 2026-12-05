import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { SalonEditor } from "@/components/owner/salon-editor";
import { CHAIR_COLUMNS, SALON_COLUMNS } from "@/lib/data/columns";
import { publicEnv } from "@/lib/env";
import { requireOwner } from "@/lib/server/owner";
import { serviceClient } from "@/lib/supabase/server";
import type { Chair, Salon } from "@/lib/types";

export const metadata: Metadata = { title: "Edit salon", robots: { index: false, follow: false } };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function EditSalonPage({ params }: PageProps<"/owner/s/[id]">) {
  if (!(await requireOwner())) redirect("/owner");
  const { id } = await params;
  if (!UUID.test(id)) notFound();

  const db = serviceClient();
  const [salon, chairs] = await Promise.all([
    db.from("salons").select(SALON_COLUMNS).eq("id", id).maybeSingle(),
    db.from("chairs").select(CHAIR_COLUMNS).eq("salon_id", id).order("sort_order"),
  ]);
  if (!salon.data) notFound();

  return <SalonEditor salon={salon.data as Salon} chairs={(chairs.data ?? []) as Chair[]} appUrl={publicEnv.appUrl} />;
}
