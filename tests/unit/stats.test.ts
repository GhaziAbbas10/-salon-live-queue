import { describe, expect, it } from "vitest";
import { todayStats } from "@/lib/queue/stats";
import { minutesAgo, ticket } from "./fixtures";

describe("todayStats", () => {
  it("is empty for no tickets", () => {
    expect(todayStats([])).toEqual({
      served: 0,
      avgWaitMinutes: null,
      avgServiceMinutes: null,
      noShows: 0,
      cancelled: 0,
    });
  });

  it("averages wait (join to call) and service (start to finish)", () => {
    const tickets = [
      ticket(1, "done", {
        joined_at: minutesAgo(60),
        called_at: minutesAgo(50),
        started_at: minutesAgo(48),
        finished_at: minutesAgo(28),
      }),
      ticket(2, "in_service", { joined_at: minutesAgo(40), called_at: minutesAgo(10), started_at: minutesAgo(9) }),
      ticket(3, "no_show", { joined_at: minutesAgo(30), called_at: minutesAgo(20), finished_at: minutesAgo(5) }),
      ticket(4, "cancelled"),
      ticket(5),
    ];
    const s = todayStats(tickets);
    expect(s.served).toBe(1);
    expect(s.avgWaitMinutes).toBe((10 + 30 + 10) / 3);
    expect(s.avgServiceMinutes).toBe(20);
    expect(s.noShows).toBe(1);
    expect(s.cancelled).toBe(1);
  });
});
