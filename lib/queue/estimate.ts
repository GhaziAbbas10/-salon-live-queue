import type { Chair, Ticket } from "@/lib/types";

const MINUTE = 60_000;

/** Number of finished services needed before today's real average replaces the salon setting. */
export const REAL_AVERAGE_MIN_SAMPLES = 3;

/**
 * Average service time in minutes. Uses today's real average once at least 3
 * services are done, otherwise the salon's setting.
 */
export function averageServiceMinutes(tickets: Ticket[], fallbackMinutes: number): number {
  const durations: number[] = [];
  for (const t of tickets) {
    if (t.status !== "done" || !t.finished_at) continue;
    const start = t.started_at ?? t.called_at;
    if (!start) continue;
    durations.push((Date.parse(t.finished_at) - Date.parse(start)) / MINUTE);
  }
  if (durations.length < REAL_AVERAGE_MIN_SAMPLES) return fallbackMinutes;
  const avg = durations.reduce((a, b) => a + b, 0) / durations.length;
  return Math.max(1, avg);
}

export type WaitEstimate = {
  /** Average service minutes used for the estimate. */
  avgMinutes: number;
  /** Estimated start time (epoch ms) for each waiting ticket. */
  startAt: Record<string, number>;
  /** Estimated start time for someone joining now, or null if no chair is active. */
  nextJoinAt: number | null;
};

/**
 * Simulates the chairs to estimate when each waiting ticket starts.
 * 1. Each active chair is free at (started_at or called_at) + avg, never
 *    earlier than now; an empty chair is free now.
 * 2. Waiting tickets, in token order, take whichever chair frees up first.
 */
export function estimateWaits(
  chairs: Chair[],
  tickets: Ticket[],
  avgServiceMinutes: number,
  now: number,
): WaitEstimate {
  const avgMinutes = averageServiceMinutes(tickets, avgServiceMinutes);
  const avgMs = avgMinutes * MINUTE;

  const freeAt: number[] = chairs
    .filter((c) => c.is_active)
    .map((chair) => {
      const current = tickets.find(
        (t) => t.chair_id === chair.id && (t.status === "called" || t.status === "in_service"),
      );
      if (!current) return now;
      const since = current.started_at ?? current.called_at;
      return since ? Math.max(now, Date.parse(since) + avgMs) : now;
    });

  const startAt: Record<string, number> = {};
  if (freeAt.length === 0) return { avgMinutes, startAt, nextJoinAt: null };

  const takeEarliestChair = (): number => {
    let best = 0;
    for (let i = 1; i < freeAt.length; i++) if (freeAt[i] < freeAt[best]) best = i;
    const start = freeAt[best];
    freeAt[best] = start + avgMs;
    return start;
  };

  const waiting = tickets.filter((t) => t.status === "waiting").sort((a, b) => a.token_number - b.token_number);
  for (const t of waiting) startAt[t.id] = takeEarliestChair();

  return { avgMinutes, startAt, nextJoinAt: takeEarliestChair() };
}

export type DurationUnits = { now: string; min: string; h: string };

const EN_UNITS: DurationUnits = { now: "Now", min: "min", h: "h" };

/** "~25 min", "~1 h 10 min", "~2 h", or "Now". */
export function formatWait(minutes: number, units: DurationUnits = EN_UNITS): string {
  if (!(minutes > 0)) return units.now;
  const m = Math.ceil(minutes);
  if (m < 60) return `~${m} ${units.min}`;
  const h = Math.floor(m / 60);
  const rest = m % 60;
  return rest ? `~${h} ${units.h} ${rest} ${units.min}` : `~${h} ${units.h}`;
}

/** Minutes from now until an estimated start time. */
export function minutesUntil(startAt: number | null | undefined, now: number): number {
  if (startAt == null) return 0;
  return Math.max(0, (startAt - now) / MINUTE);
}
