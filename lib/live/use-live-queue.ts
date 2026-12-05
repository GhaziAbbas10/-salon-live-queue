"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { publicClient } from "@/lib/supabase/public";
import { fetchSnapshot } from "./snapshot";

const POLL_MS = 15_000;
const DEBOUNCE_MS = 250;

export type LiveStatus = "live" | "reconnecting";

/**
 * Keeps a queue snapshot fresh. Subscribes to Supabase Realtime changes on the
 * salon's tickets, chairs and salon row and re-fetches the whole snapshot on
 * any change (simpler than patching). If the connection drops, polls every
 * 15 s and reports "reconnecting". Also re-syncs when the tab becomes visible,
 * since phones put background tabs to sleep.
 *
 * `load` defaults to the public snapshot; staff pages pass their own loader.
 */
export function useLiveQueue<S extends { salon: { id: string } }>(
  initial: S,
  load?: () => Promise<S>,
): { data: S; status: LiveStatus; refresh: () => void } {
  const salonId = initial.salon.id;
  const [data, setData] = useState<S>(initial);
  const [status, setStatus] = useState<LiveStatus>("live");

  const loadRef = useRef(load);
  useEffect(() => {
    loadRef.current = load;
  });

  const inFlight = useRef(false);
  const queued = useRef(false);
  const debounce = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const doFetch = useCallback(async () => {
    if (inFlight.current) {
      queued.current = true;
      return;
    }
    inFlight.current = true;
    try {
      // Events that arrive mid-fetch trigger one more fetch afterwards.
      do {
        queued.current = false;
        try {
          const next = loadRef.current
            ? await loadRef.current()
            : ((await fetchSnapshot(publicClient(), salonId)) as unknown as S);
          setData(next);
        } catch {
          // Keep showing the last good snapshot; the next event or poll retries.
        }
      } while (queued.current);
    } finally {
      inFlight.current = false;
    }
  }, [salonId]);

  const refresh = useCallback(() => {
    clearTimeout(debounce.current);
    debounce.current = setTimeout(() => void doFetch(), DEBOUNCE_MS);
  }, [doFetch]);

  // Realtime subscription.
  useEffect(() => {
    const client = publicClient();
    const channel = client
      .channel(`queue:${salonId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "tickets", filter: `salon_id=eq.${salonId}` }, refresh)
      // Delete events can't be filtered server-side; any delete just triggers a re-fetch.
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "tickets" }, refresh)
      .on("postgres_changes", { event: "*", schema: "public", table: "chairs", filter: `salon_id=eq.${salonId}` }, refresh)
      .on("postgres_changes", { event: "*", schema: "public", table: "salons", filter: `id=eq.${salonId}` }, refresh)
      .subscribe((state) => {
        if (state === "SUBSCRIBED") {
          setStatus("live");
          refresh(); // catch up on anything missed while disconnected
        } else if (state === "CHANNEL_ERROR" || state === "TIMED_OUT" || state === "CLOSED") {
          setStatus("reconnecting");
        }
      });
    return () => {
      clearTimeout(debounce.current);
      void client.removeChannel(channel);
    };
  }, [salonId, refresh]);

  // Polling fallback while disconnected.
  useEffect(() => {
    if (status !== "reconnecting") return;
    const id = setInterval(() => void doFetch(), POLL_MS);
    return () => clearInterval(id);
  }, [status, doFetch]);

  // Re-sync when the tab wakes up or the network returns.
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible") refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", refresh);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", refresh);
    };
  }, [refresh]);

  return { data, status, refresh };
}

/** Current time, re-rendered every `intervalMs`. Starts from `initial` so server and client markup match. */
export function useNow(initial: number, intervalMs = 15_000): number {
  const [now, setNow] = useState(initial);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0);
    const id = setInterval(tick, intervalMs);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, [intervalMs]);
  return now;
}

const noopSubscribe = () => () => {};

/**
 * A value that only exists in the browser (localStorage, permissions).
 * Renders `serverValue` on the server and during hydration, then the real value.
 * `get` must return a primitive so React can compare snapshots.
 */
export function useBrowserValue<T extends string | number | boolean | null>(get: () => T, serverValue: T): T {
  return useSyncExternalStore(noopSubscribe, get, () => serverValue);
}
