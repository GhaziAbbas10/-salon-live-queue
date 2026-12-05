"use client";

// localStorage can be missing or throw (private mode, blocked storage), so
// every access is wrapped and failures fall back to "nothing saved".

export type SavedTicket = { ticketId: string; key: string | null; date: string };

const ticketKey = (slug: string) => `slq:ticket:${slug}`;

function read<T>(key: string): T | null {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function write(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore: the ticket link still works.
  }
}

function remove(key: string): void {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignore.
  }
}

export const savedTicket = {
  get: (slug: string) => read<SavedTicket>(ticketKey(slug)),
  set: (slug: string, value: SavedTicket) => write(ticketKey(slug), value),
  clear: (slug: string) => remove(ticketKey(slug)),
};

/** Which alerts have already fired for a ticket, so each plays only once. */
export const firedAlerts = {
  get: (ticketId: string) => read<{ soon?: boolean; turn?: boolean }>(`slq:alerts:${ticketId}`) ?? {},
  set: (ticketId: string, value: { soon?: boolean; turn?: boolean }) => write(`slq:alerts:${ticketId}`, value),
};

/** Whether we've already asked this browser about notifications. */
export const notifyAsked = {
  get: () => read<boolean>("slq:notify-asked") === true,
  set: () => write("slq:notify-asked", true),
};
