"use client";

// Browser alerts for the customer's ticket page: chime, vibration, a flashing
// tab title and (if allowed) a system notification.

let audioCtx: AudioContext | null = null;

/**
 * Browsers only allow sound after a user gesture. Call this from a tap
 * handler (e.g. the Join button) so later chimes can play.
 */
export function unlockAudio(): void {
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    audioCtx ??= new Ctx();
    if (audioCtx.state === "suspended") void audioCtx.resume();
  } catch {
    // Audio is a nice-to-have.
  }
}

/** A short two-note chime. */
export function playChime(): void {
  if (!audioCtx || audioCtx.state !== "running") return;
  const notes = [880, 1318.5];
  const start = audioCtx.currentTime;
  notes.forEach((freq, i) => {
    const osc = audioCtx!.createOscillator();
    const gain = audioCtx!.createGain();
    osc.type = "sine";
    osc.frequency.value = freq;
    const t0 = start + i * 0.18;
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(0.35, t0 + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.6);
    osc.connect(gain).connect(audioCtx!.destination);
    osc.start(t0);
    osc.stop(t0 + 0.65);
  });
}

export function vibrate(): void {
  try {
    navigator.vibrate?.([200, 100, 200, 100, 400]);
  } catch {
    // Not supported (e.g. iOS Safari).
  }
}

let flashTimer: ReturnType<typeof setInterval> | undefined;

/** Alternate the tab title until the page is visible and focused again (max 60 s). */
export function flashTitle(message: string): void {
  stopFlashTitle();
  const original = document.title;
  let on = false;
  let ticks = 0;
  flashTimer = setInterval(() => {
    ticks++;
    const seen = document.visibilityState === "visible" && document.hasFocus();
    if ((seen && ticks > 6) || ticks > 60) {
      stopFlashTitle();
      document.title = original;
      return;
    }
    on = !on;
    document.title = on ? message : original;
  }, 1000);
}

export function stopFlashTitle(): void {
  clearInterval(flashTimer);
  flashTimer = undefined;
}

export function canAskNotifications(): boolean {
  return typeof window !== "undefined" && "Notification" in window && Notification.permission === "default";
}

export async function askNotificationPermission(): Promise<boolean> {
  try {
    return (await Notification.requestPermission()) === "granted";
  } catch {
    return false;
  }
}

export function showNotification(title: string, body: string): void {
  try {
    if (!("Notification" in window) || Notification.permission !== "granted") return;
    // Some mobile browsers only allow notifications from a service worker and throw here.
    new Notification(title, { body, tag: "queue-alert" });
  } catch {
    // The on-screen alert, chime and vibration still fire.
  }
}

/** Fire every alert channel at once. */
export function alertCustomer(opts: { title: string; body: string; tabTitle: string }): void {
  playChime();
  vibrate();
  flashTitle(opts.tabTitle);
  showNotification(opts.title, opts.body);
}
