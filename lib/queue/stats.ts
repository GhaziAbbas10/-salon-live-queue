import type { Ticket } from "@/lib/types";

export type TodayStats = {
  served: number;
  /** Average minutes from joining to being called, or null if nobody was called yet. */
  avgWaitMinutes: number | null;
  /** Average minutes in the chair for finished services, or null. */
  avgServiceMinutes: number | null;
  noShows: number;
  cancelled: number;
};

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const minutesBetween = (from: string, to: string) => (Date.parse(to) - Date.parse(from)) / 60_000;

export function todayStats(tickets: Ticket[]): TodayStats {
  const waits: number[] = [];
  const services: number[] = [];
  let served = 0;
  let noShows = 0;
  let cancelled = 0;

  for (const t of tickets) {
    if (t.called_at) waits.push(minutesBetween(t.joined_at, t.called_at));
    if (t.status === "done") {
      served++;
      const start = t.started_at ?? t.called_at;
      if (start && t.finished_at) services.push(minutesBetween(start, t.finished_at));
    } else if (t.status === "no_show") noShows++;
    else if (t.status === "cancelled") cancelled++;
  }

  return { served, avgWaitMinutes: mean(waits), avgServiceMinutes: mean(services), noShows, cancelled };
}
