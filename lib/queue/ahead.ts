import type { Ticket, TicketStatus } from "@/lib/types";

export const ACTIVE_STATUSES: TicketStatus[] = ["waiting", "called", "in_service"];

/** Number of today's waiting tickets with a lower token number. */
export function aheadOf(tickets: Ticket[], ticket: Pick<Ticket, "status" | "token_number">): number {
  if (ticket.status !== "waiting") return 0;
  return tickets.filter((t) => t.status === "waiting" && t.token_number < ticket.token_number).length;
}

/** Tickets at a chair first, then the waiting line, each in token order. */
export function activeQueue(tickets: Ticket[]): Ticket[] {
  const byToken = (a: Ticket, b: Ticket) => a.token_number - b.token_number;
  const atChair = tickets.filter((t) => t.status === "called" || t.status === "in_service").sort(byToken);
  const waiting = tickets.filter((t) => t.status === "waiting").sort(byToken);
  return [...atChair, ...waiting];
}

export function waitingCount(tickets: Ticket[]): number {
  return tickets.filter((t) => t.status === "waiting").length;
}
