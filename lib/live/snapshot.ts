import type { SupabaseClient } from "@supabase/supabase-js";
import { CHAIR_COLUMNS, SALON_COLUMNS, TICKET_COLUMNS } from "@/lib/data/columns";
import type { Chair, Salon, Ticket } from "@/lib/types";

/** Everything a public queue page needs. Contains no personal data. */
export type QueueSnapshot = {
  salon: Salon;
  chairs: Chair[];
  /** Today's tickets (in the salon's time zone). */
  tickets: Ticket[];
  /** Server time when fetched (epoch ms). */
  fetchedAt: number;
};

/** Fetch with the public (anon) client. Works on the server and in the browser. */
export async function fetchSnapshot(client: SupabaseClient, salonId: string): Promise<QueueSnapshot> {
  const [salon, chairs, tickets] = await Promise.all([
    client.from("salons").select(SALON_COLUMNS).eq("id", salonId).single(),
    client
      .from("chairs")
      .select(CHAIR_COLUMNS)
      .eq("salon_id", salonId)
      .order("sort_order"),
    client.from("tickets_today").select(TICKET_COLUMNS).eq("salon_id", salonId).order("token_number"),
  ]);
  if (salon.error) throw salon.error;
  if (chairs.error) throw chairs.error;
  if (tickets.error) throw tickets.error;
  return {
    salon: salon.data as Salon,
    chairs: chairs.data as Chair[],
    tickets: tickets.data as Ticket[],
    fetchedAt: Date.now(),
  };
}
