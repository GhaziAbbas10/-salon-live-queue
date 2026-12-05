import "server-only";
import { getSalonBySlug } from "@/lib/data/public";
import { fetchSnapshot, type QueueSnapshot } from "@/lib/live/snapshot";
import { ACTIVE_STATUSES } from "@/lib/queue/ahead";
import { hasStaffSession } from "@/lib/server/session";
import { serviceClient } from "@/lib/supabase/server";
import type { Salon } from "@/lib/types";

export type Contact = { name: string; phone: string | null };

/** The public snapshot plus names and phones of today's active tickets. Staff only. */
export type AdminSnapshot = QueueSnapshot & { contacts: Record<string, Contact> };

/** The salon if this request has a valid staff session for it, else null. */
export async function requireStaff(slug: string): Promise<Salon | null> {
  const salon = await getSalonBySlug(slug);
  if (!salon) return null;
  return (await hasStaffSession(slug, salon.id)) ? salon : null;
}

export async function loadAdminSnapshot(salonId: string): Promise<AdminSnapshot> {
  const db = serviceClient();
  const snapshot = await fetchSnapshot(db, salonId);
  const activeIds = snapshot.tickets.filter((t) => ACTIVE_STATUSES.includes(t.status)).map((t) => t.id);

  const contacts: Record<string, Contact> = {};
  if (activeIds.length) {
    const { data, error } = await db
      .from("ticket_contacts")
      .select("ticket_id, customer_name, phone_e164")
      .in("ticket_id", activeIds);
    if (error) throw error;
    for (const c of data) contacts[c.ticket_id] = { name: c.customer_name, phone: c.phone_e164 };
  }
  return { ...snapshot, contacts };
}
