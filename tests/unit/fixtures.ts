import type { Chair, Ticket, TicketStatus } from "@/lib/types";

export const NOW = Date.parse("2026-12-05T12:00:00Z");
export const minutesAgo = (m: number) => new Date(NOW - m * 60_000).toISOString();

export function chair(id: string, isActive = true): Chair {
  return { id, salon_id: "s", label: id, sort_order: 0, is_active: isActive };
}

export function ticket(n: number, status: TicketStatus = "waiting", extra: Partial<Ticket> = {}): Ticket {
  return {
    id: `t${n}`,
    salon_id: "s",
    service_date: "2026-12-05",
    token_number: n,
    token_label: `A-${n}`,
    status,
    chair_id: null,
    source: "online",
    joined_at: minutesAgo(60),
    called_at: null,
    started_at: null,
    finished_at: null,
    soon_alert_at: null,
    turn_alert_at: null,
    ...extra,
  };
}

/** A finished service that took `duration` minutes and ended `endedAgo` minutes ago. */
export function done(n: number, duration: number, endedAgo = 0): Ticket {
  return ticket(n, "done", {
    started_at: minutesAgo(endedAgo + duration),
    finished_at: minutesAgo(endedAgo),
  });
}
