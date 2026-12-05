import { describe, expect, it } from "vitest";
import { activeQueue, aheadOf } from "@/lib/queue/ahead";
import { ticket } from "./fixtures";

describe("aheadOf", () => {
  const tickets = [
    ticket(24, "in_service", { chair_id: "c1" }),
    ticket(25, "called", { chair_id: "c2" }),
    ticket(26),
    ticket(27, "cancelled"),
    ticket(28),
    ticket(29),
    ticket(30),
  ];

  it("counts only waiting tickets with a lower number", () => {
    expect(aheadOf(tickets, tickets[5])).toBe(2); // A-29: A-26, A-28
  });

  it("is 0 for the first in line", () => {
    expect(aheadOf(tickets, tickets[2])).toBe(0);
  });

  it("is 0 once the ticket is no longer waiting", () => {
    expect(aheadOf(tickets, tickets[1])).toBe(0);
  });

  it("does not depend on array order", () => {
    expect(aheadOf([...tickets].reverse(), tickets[6])).toBe(3);
  });
});

describe("activeQueue", () => {
  it("lists tickets at a chair first, then waiting, skipping finished ones", () => {
    const list = activeQueue([ticket(3), ticket(1, "done"), ticket(2, "in_service"), ticket(4, "called")]);
    expect(list.map((t) => t.token_label)).toEqual(["A-2", "A-4", "A-3"]);
  });
});
