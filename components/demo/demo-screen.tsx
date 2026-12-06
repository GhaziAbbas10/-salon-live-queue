"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { autoPlayStep, resetDemo, simulateRushHour } from "@/app/demo/actions";
import { Pill } from "@/components/ui";
import { AUTOPLAY_SECONDS } from "@/lib/demo";

const PHONE_KEY = "slq:demo-phone";

type PhoneTicket = { ticketId: string; key: string };

function loadPhone(): PhoneTicket | null {
  try {
    const raw = window.localStorage.getItem(PHONE_KEY);
    return raw ? (JSON.parse(raw) as PhoneTicket) : null;
  } catch {
    return null;
  }
}

function savePhone(value: PhoneTicket | null) {
  try {
    if (value) window.localStorage.setItem(PHONE_KEY, JSON.stringify(value));
    else window.localStorage.removeItem(PHONE_KEY);
  } catch {
    // Not critical: the phone panel just starts on the join page after a reload.
  }
}

export function DemoScreen({ slug }: { slug: string }) {
  const [phone, setPhone] = useState<PhoneTicket | null>(null);
  const [phoneFrameKey, setPhoneFrameKey] = useState(0);
  const [autoPlay, setAutoPlay] = useState(false);
  const [log, setLog] = useState("Press “Simulate rush hour” to fill the salon.");
  const [pending, startTransition] = useTransition();
  const phoneRef = useRef<PhoneTicket | null>(null);

  // Restore the phone's ticket after a page reload.
  useEffect(() => {
    const saved = loadPhone();
    phoneRef.current = saved;
    if (saved) setPhone(saved); // eslint-disable-line react-hooks/set-state-in-effect
  }, []);

  const phoneSrc = phone ? `/s/${slug}/t/${phone.ticketId}?k=${encodeURIComponent(phone.key)}` : `/s/${slug}`;

  // Auto-play: one step every few seconds until the phone's customer is called.
  useEffect(() => {
    if (!autoPlay) return;
    let stopped = false;
    const step = async () => {
      const res = await autoPlayStep({ phoneTicketId: phoneRef.current?.ticketId ?? null }).catch(() => null);
      if (stopped || !res) return;
      if (!res.ok) {
        setLog(res.error);
        setAutoPlay(false);
        return;
      }
      setLog(res.message);
      if (phoneRef.current && res.phoneStatus === null) {
        // The phone's ticket was deleted (e.g. Reset demo in another tab): stop
        // instead of moving the queue with nobody to watch it.
        setLog("The demo was reset elsewhere. Auto-play stopped. Press “Simulate rush hour” to start again.");
        setAutoPlay(false);
      } else if (res.phoneStatus && res.phoneStatus !== "waiting") {
        setLog(`${res.message} · Customer's turn! Auto-play paused.`);
        setAutoPlay(false);
      }
    };
    void step();
    const id = setInterval(() => void step(), AUTOPLAY_SECONDS * 1000);
    return () => {
      stopped = true;
      clearInterval(id);
    };
  }, [autoPlay]);

  function onSimulate() {
    setAutoPlay(false);
    setLog("Filling the salon…");
    startTransition(async () => {
      const res = await simulateRushHour().catch(() => null);
      if (!res?.ok) {
        setLog(res && !res.ok ? res.error : "Something went wrong. Please try again.");
        return;
      }
      const next = { ticketId: res.ticketId, key: res.key };
      phoneRef.current = next;
      savePhone(next);
      setPhone(next);
      setLog("Rush hour: every chair is busy and the customer on the phone is 4th in line. Press Auto-play.");
    });
  }

  function onReset() {
    setAutoPlay(false);
    startTransition(async () => {
      const res = await resetDemo().catch(() => null);
      phoneRef.current = null;
      savePhone(null);
      setPhone(null);
      setPhoneFrameKey((k) => k + 1);
      setLog(res?.ok ? "Demo reset. The salon is empty." : "Could not reset the demo.");
    });
  }

  return (
    <main className="flex h-dvh min-h-[560px] flex-col gap-3 overflow-hidden p-3 lg:p-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link href="/" className="font-heading text-lg font-extrabold">
            Live Queue
          </Link>
          <Pill tone="success" live>
            Live demo
          </Pill>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className="btn btn-primary btn-sm" disabled={pending} onClick={onSimulate}>
            Simulate rush hour
          </button>
          <button
            type="button"
            className={`btn btn-sm ${autoPlay ? "btn-attention" : "btn-success"}`}
            aria-pressed={autoPlay}
            disabled={pending}
            onClick={() => setAutoPlay((on) => !on)}
          >
            {autoPlay ? "■ Stop auto-play" : "▶ Auto-play"}
          </button>
          <button type="button" className="btn btn-ghost btn-sm" disabled={pending} onClick={onReset}>
            Reset demo
          </button>
        </div>
      </header>

      <p role="status" aria-live="polite" className="truncate text-sm text-muted">
        {log}
      </p>

      <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 md:grid-cols-[minmax(220px,0.62fr)_minmax(0,1.3fr)_minmax(0,1.5fr)]">
        <Panel title="Customer's phone">
          <PhoneFrame>
            <ScaledFrame key={phoneFrameKey} src={phoneSrc} title="Customer's phone" width={390} fitWidth />
          </PhoneFrame>
        </Panel>
        <Panel title="Staff dashboard">
          <ScaledFrame src="/demo/staff" title="Staff dashboard" width={1180} fitWidth />
        </Panel>
        <Panel title="TV in the salon">
          <div className="flex h-full items-start">
            <div className="aspect-video w-full overflow-hidden rounded-xl border-4 border-line">
              <ScaledFrame src={`/s/${slug}/display`} title="TV display" width={1600} height={900} />
            </div>
          </div>
        </Panel>
      </div>
    </main>
  );
}

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section aria-label={title} className="flex min-h-[420px] min-w-0 flex-col gap-2 md:min-h-0">
      <h2 className="stat-label">{title}</h2>
      <div className="min-h-0 flex-1">{children}</div>
    </section>
  );
}

function PhoneFrame({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto flex h-full max-w-full items-start justify-center">
      <div className="relative flex aspect-[390/844] h-full max-w-full flex-col overflow-hidden rounded-[2.2rem] border-[7px] border-line bg-bg pt-6 shadow-[var(--card-shadow)]">
        <div aria-hidden className="absolute top-1.5 left-1/2 z-10 h-3.5 w-20 -translate-x-1/2 rounded-full bg-line" />
        <div className="min-h-0 flex-1">{children}</div>
      </div>
    </div>
  );
}

/**
 * An iframe rendered at a fixed "device" size and scaled to fit its box, so
 * each panel looks like the real screen. With `fitWidth`, it fills the width
 * and gets as tall as the box allows (scrollable inside).
 */
function ScaledFrame({
  src,
  title,
  width,
  height,
  fitWidth = false,
}: {
  src: string;
  title: string;
  width: number;
  height?: number;
  fitWidth?: boolean;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ w: 0, h: 0 });

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => setBox({ w: entry.contentRect.width, h: entry.contentRect.height }));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const scale = box.w === 0 ? 0 : fitWidth || !height ? box.w / width : Math.min(box.w / width, box.h / height);
  const frameHeight = fitWidth || !height ? (scale ? box.h / scale : 0) : height;
  const left = Math.max(0, (box.w - width * scale) / 2);

  return (
    <div ref={boxRef} className="relative h-full w-full overflow-hidden rounded-xl">
      {scale > 0 && (
        <iframe
          src={src}
          title={title}
          className="absolute top-0 border-0 bg-bg"
          style={{ width, height: frameHeight, left, transform: `scale(${scale})`, transformOrigin: "top left" }}
        />
      )}
    </div>
  );
}
