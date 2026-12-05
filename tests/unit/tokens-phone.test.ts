import { describe, expect, it } from "vitest";
import { normalizePkPhone } from "@/lib/queue/phone";
import { serviceDate, tokenLabel } from "@/lib/queue/tokens";

describe("tokenLabel", () => {
  it("joins prefix and number with a dash", () => {
    expect(tokenLabel("A", 27)).toBe("A-27");
    expect(tokenLabel("VIP", 1)).toBe("VIP-1");
  });
});

describe("serviceDate", () => {
  it("uses the salon's time zone, not UTC", () => {
    // 20:30 UTC on 4 Dec is already 01:30 on 5 Dec in Karachi (UTC+5).
    const now = new Date("2026-12-04T20:30:00Z");
    expect(serviceDate(now, "Asia/Karachi")).toBe("2026-12-05");
    expect(serviceDate(now, "UTC")).toBe("2026-12-04");
  });
});

describe("normalizePkPhone", () => {
  it.each([
    ["03001234567", "+923001234567"],
    ["0300 1234567", "+923001234567"],
    ["0300-123-4567", "+923001234567"],
    ["+92 300 1234567", "+923001234567"],
    ["+923001234567", "+923001234567"],
    ["923001234567", "+923001234567"],
    ["00923001234567", "+923001234567"],
    ["3001234567", "+923001234567"],
    ["(0321) 765-4321", "+923217654321"],
  ])("normalises %s", (input, expected) => {
    expect(normalizePkPhone(input)).toBe(expected);
  });

  it.each([
    "",
    "abc",
    "0300123456", // too short
    "030012345678", // too long
    "0421234567", // landline
    "+14155550123", // not Pakistan
    "+92 21 1234567", // Karachi landline
  ])("rejects %j", (input) => {
    expect(normalizePkPhone(input)).toBeNull();
  });
});
