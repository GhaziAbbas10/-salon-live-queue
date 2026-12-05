export function tokenLabel(prefix: string, tokenNumber: number): string {
  return `${prefix}-${tokenNumber}`;
}

/** The calendar date (YYYY-MM-DD) at `now` in the given IANA time zone. */
export function serviceDate(now: Date, timeZone: string): string {
  // en-CA formats dates as YYYY-MM-DD.
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}
