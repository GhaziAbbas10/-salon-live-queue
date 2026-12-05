import { describe, expect, it } from "vitest";
import { averageServiceMinutes, estimateWaits, formatWait, minutesUntil } from "@/lib/queue/estimate";
import { NOW, chair, done, minutesAgo, ticket } from "./fixtures";

const waitMin = (startAt: number | undefined | null) => minutesUntil(startAt, NOW);

describe("estimateWaits", () => {
  it("empty queue: a new customer can start now", () => {
    const est = estimateWaits([chair("c1"), chair("c2")], [], 30, NOW);
    expect(est.startAt).toEqual({});
    expect(waitMin(est.nextJoinAt)).toBe(0);
  });

  it("all chairs busy: waiting tickets take the chair that frees first", () => {
    const chairs = [chair("c1"), chair("c2")];
    const tickets = [
      ticket(1, "in_service", { chair_id: "c1", started_at: minutesAgo(20) }), // free in 10
      ticket(2, "called", { chair_id: "c2", called_at: minutesAgo(5) }), // free in 25
      ticket(3),
      ticket(4),
      ticket(5),
    ];
    const est = estimateWaits(chairs, tickets, 30, NOW);
    expect(waitMin(est.startAt.t3)).toBe(10); // c1 frees at +10
    expect(waitMin(est.startAt.t4)).toBe(25); // c2 frees at +25
    expect(waitMin(est.startAt.t5)).toBe(40); // c1 again: 10 + 30
    expect(waitMin(est.nextJoinAt)).toBe(55); // c2 again: 25 + 30
  });

  it("more chairs than customers: everyone starts now", () => {
    const chairs = [chair("c1"), chair("c2"), chair("c3")];
    const est = estimateWaits(chairs, [ticket(1), ticket(2)], 30, NOW);
    expect(waitMin(est.startAt.t1)).toBe(0);
    expect(waitMin(est.startAt.t2)).toBe(0);
    expect(waitMin(est.nextJoinAt)).toBe(0);
  });

  it("an overrunning service counts as freeing up now, not in the past", () => {
    const tickets = [ticket(1, "in_service", { chair_id: "c1", started_at: minutesAgo(45) }), ticket(2)];
    const est = estimateWaits([chair("c1")], tickets, 30, NOW);
    expect(waitMin(est.startAt.t2)).toBe(0);
  });

  it("ignores disabled chairs, and returns null with no active chair", () => {
    const est = estimateWaits([chair("c1", false)], [ticket(1)], 30, NOW);
    expect(est.startAt).toEqual({});
    expect(est.nextJoinAt).toBeNull();
  });

  it("uses the salon default until 3 services are done", () => {
    const tickets = [done(1, 10), done(2, 10), ticket(3)];
    const est = estimateWaits([chair("c1")], [...tickets, ticket(4)], 30, NOW);
    expect(est.avgMinutes).toBe(30);
    expect(waitMin(est.startAt.t4)).toBe(30);
  });

  it("switches to today's real average after 3 services", () => {
    const tickets = [done(1, 10), done(2, 20), done(3, 30), ticket(4), ticket(5)];
    const est = estimateWaits([chair("c1")], tickets, 45, NOW);
    expect(est.avgMinutes).toBe(20);
    expect(waitMin(est.startAt.t4)).toBe(0);
    expect(waitMin(est.startAt.t5)).toBe(20);
  });
});

describe("averageServiceMinutes", () => {
  it("falls back to called_at when a service never got 'Started'", () => {
    const t = (n: number) =>
      ticket(n, "done", { called_at: minutesAgo(15), finished_at: minutesAgo(0) });
    expect(averageServiceMinutes([t(1), t(2), t(3)], 30)).toBe(15);
  });

  it("ignores no-shows and cancellations", () => {
    const tickets = [done(1, 12), done(2, 12), ticket(3, "no_show"), ticket(4, "cancelled")];
    expect(averageServiceMinutes(tickets, 30)).toBe(30);
  });
});

describe("formatWait", () => {
  it.each([
    [0, "Now"],
    [0.2, "~1 min"],
    [25, "~25 min"],
    [59.5, "~1 h"],
    [60, "~1 h"],
    [70, "~1 h 10 min"],
    [125, "~2 h 5 min"],
  ])("%d minutes -> %s", (minutes, expected) => {
    expect(formatWait(minutes)).toBe(expected);
  });
});
