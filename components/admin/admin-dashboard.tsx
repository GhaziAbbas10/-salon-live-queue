"use client";

import { useRouter } from "next/navigation";
import { useCallback, useId, useState, useTransition } from "react";
import {
  addWalkIn,
  advanceChair,
  logoutStaff,
  markAlerted,
  removeTicket,
  setQueueOpen,
  startService,
  type ActionResult,
} from "@/app/s/[slug]/admin/actions";
import { SalonLogo } from "@/components/salon-header";
import { Pill, StatChip } from "@/components/ui";
import { useLiveQueue, useNow } from "@/lib/live/use-live-queue";
import { fillTemplate, templateFor, ticketLink, waMeLink, type AlertKind } from "@/lib/notify/templates";
import { averageServiceMinutes } from "@/lib/queue/estimate";
import { todayStats } from "@/lib/queue/stats";
import type { AdminSnapshot, Contact } from "@/lib/server/staff";
import type { Chair, Salon, Ticket } from "@/lib/types";

type Run = (key: string, action: () => Promise<ActionResult>) => void;

export function AdminDashboard({ initial, appUrl }: { initial: AdminSnapshot; appUrl: string }) {
  const router = useRouter();
  const slug = initial.salon.slug;

  const load = useCallback(async (): Promise<AdminSnapshot> => {
    const res = await fetch(`/s/${slug}/admin/snapshot`, { cache: "no-store" });
    if (res.status === 401) {
      router.refresh(); // session expired: show the PIN screen
      throw new Error("unauthorized");
    }
    if (!res.ok) throw new Error(`snapshot ${res.status}`);
    return res.json();
  }, [slug, router]);

  const { data, status, refresh } = useLiveQueue(initial, load);
  const now = useNow(initial.fetchedAt, 1_000);
  const { salon, chairs, tickets, contacts } = data;

  const [pendingKey, setPendingKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  const run: Run = (key, action) => {
    setError(null);
    setPendingKey(key);
    startTransition(async () => {
      const res = await action().catch(() => ({ ok: false as const, error: "Network error. Please try again." }));
      setPendingKey(null);
      if (!res.ok) {
        if (res.error === "unauthorized") router.refresh();
        else setError(res.error);
      }
      refresh();
    });
  };

  const waiting = tickets.filter((t) => t.status === "waiting").sort((a, b) => a.token_number - b.token_number);
  const stats = todayStats(tickets);
  const avgMinutes = averageServiceMinutes(tickets, salon.avg_service_minutes);
  const activeChairs = chairs.filter((c) => c.is_active);
  const busy = tickets.filter((t) => t.status === "called" || t.status === "in_service").length;
  const wa = (ticket: Ticket, kind: AlertKind) =>
    whatsappHref(salon, appUrl, ticket, contacts[ticket.id], kind, chairs.find((c) => c.id === ticket.chair_id)?.label ?? "");

  return (
    <main dir="ltr" lang="en" className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <SalonLogo salon={salon} />
          <div className="min-w-0">
            <h1 className="truncate font-heading text-xl font-bold">{salon.name}</h1>
            <p className="text-sm text-muted">Staff dashboard</p>
          </div>
          {status === "live" ? (
            <Pill tone="success" live>
              Live
            </Pill>
          ) : (
            <Pill tone="warning">Reconnecting…</Pill>
          )}
        </div>
        <div className="flex items-center gap-3">
          <QueueToggle
            open={salon.is_queue_open}
            pending={pendingKey === "toggle"}
            onChange={(open) => run("toggle", () => setQueueOpen({ slug, open }))}
          />
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => run("logout", async () => {
              const res = await logoutStaff({ slug });
              router.refresh();
              return res;
            })}
          >
            Log out
          </button>
        </div>
      </header>

      {error && (
        <p role="alert" className="card card-warning p-3 text-sm font-semibold text-danger">
          {error}
        </p>
      )}

      <section aria-label="Today's stats" className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <StatChip label="Waiting" value={waiting.length} tone={waiting.length ? "warning" : undefined} />
        <StatChip label={`Chairs ${busy}/${activeChairs.length}`} value={busy >= activeChairs.length && activeChairs.length ? "Full" : `${activeChairs.length - busy} free`} tone={busy >= activeChairs.length ? "danger" : "success"} />
        <StatChip label="Served today" value={stats.served} />
        <StatChip label="Avg wait" value={minutesText(stats.avgWaitMinutes)} />
        <StatChip label="Avg service" value={minutesText(stats.avgServiceMinutes)} />
        <StatChip label="No-show / left" value={`${stats.noShows} / ${stats.cancelled}`} />
      </section>

      <section aria-labelledby="chairs-heading" className="flex flex-col gap-3">
        <h2 id="chairs-heading" className="stat-label">
          Chairs
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {chairs.map((chair) => (
            <ChairCard
              key={chair.id}
              chair={chair}
              salon={salon}
              ticket={tickets.find((t) => t.chair_id === chair.id && (t.status === "called" || t.status === "in_service"))}
              contacts={contacts}
              now={now}
              avgMinutes={avgMinutes}
              anyoneWaiting={waiting.length > 0}
              pendingKey={pendingKey}
              run={run}
              wa={wa}
            />
          ))}
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-3">
        <section aria-labelledby="waiting-heading" className="flex flex-col gap-3 lg:col-span-2">
          <h2 id="waiting-heading" className="stat-label">
            Waiting list ({waiting.length})
          </h2>
          {waiting.length === 0 ? (
            <p className="card p-4 text-muted">Nobody is waiting.</p>
          ) : (
            <ol className="flex flex-col gap-2">
              {waiting.map((ticket, index) => (
                <WaitingRow
                  key={ticket.id}
                  ticket={ticket}
                  contact={contacts[ticket.id]}
                  salon={salon}
                  now={now}
                  near={index <= salon.notify_when_ahead}
                  pendingKey={pendingKey}
                  run={run}
                  wa={wa}
                />
              ))}
            </ol>
          )}
        </section>

        <WalkInForm slug={slug} pending={pendingKey === "walkin"} run={run} />
      </div>
    </main>
  );
}

function whatsappHref(
  salon: Salon,
  appUrl: string,
  ticket: Ticket,
  contact: Contact | undefined,
  kind: AlertKind,
  chairLabel: string,
): string | null {
  if (!contact?.phone) return null;
  const text = fillTemplate(templateFor(salon, kind), {
    name: contact.name,
    token: ticket.token_label,
    salon: salon.name,
    chair: chairLabel,
    link: ticketLink(appUrl, salon.slug, ticket.id),
  });
  return waMeLink(contact.phone, text);
}

function minutesText(minutes: number | null): string {
  if (minutes === null) return "—";
  return minutes < 60 ? `${Math.round(minutes)}m` : `${Math.floor(minutes / 60)}h ${Math.round(minutes % 60)}m`;
}

function clock(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return m >= 60 ? `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}:${String(s).padStart(2, "0")}` : `${m}:${String(s).padStart(2, "0")}`;
}

function ChairCard({
  chair,
  salon,
  ticket,
  contacts,
  now,
  avgMinutes,
  anyoneWaiting,
  pendingKey,
  run,
  wa,
}: {
  chair: Chair;
  salon: Salon;
  ticket: Ticket | undefined;
  contacts: Record<string, Contact>;
  now: number;
  avgMinutes: number;
  anyoneWaiting: boolean;
  pendingKey: string | null;
  run: Run;
  wa: (ticket: Ticket, kind: AlertKind) => string | null;
}) {
  const slug = salon.slug;
  const busyKey = `chair:${chair.id}`;
  const pending = pendingKey === busyKey;

  if (!chair.is_active) {
    return (
      <article className="card flex flex-col gap-2 p-4 opacity-60">
        <h3 className="font-heading text-lg font-bold">{chair.label}</h3>
        <p className="text-sm text-muted">Disabled</p>
      </article>
    );
  }

  if (!ticket) {
    return (
      <article className="card flex flex-col gap-3 p-4">
        <div className="flex items-center justify-between">
          <h3 className="font-heading text-lg font-bold">{chair.label}</h3>
          <Pill tone="muted">Free</Pill>
        </div>
        <button
          type="button"
          className="btn btn-primary"
          disabled={!anyoneWaiting || pending}
          onClick={() => run(busyKey, () => advanceChair({ slug, chairId: chair.id, expectedTicketId: null, outcome: "done" }))}
        >
          {pending ? "Calling…" : anyoneWaiting ? "Call next" : "Nobody waiting"}
        </button>
      </article>
    );
  }

  const contact = contacts[ticket.id];
  const inChair = ticket.status === "in_service";
  const since = Date.parse((inChair ? ticket.started_at : ticket.called_at) ?? ticket.joined_at);
  const elapsed = now - since;
  const graceOver = !inChair && elapsed > salon.no_show_grace_minutes * 60_000;
  const href = wa(ticket, "turn");

  return (
    <article className={`card ${inChair ? "card-success" : "card-primary"} flex flex-col gap-3 p-4`}>
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-heading text-lg font-bold">{chair.label}</h3>
        <div className="flex flex-wrap items-center justify-end gap-1.5">
          {graceOver && <Pill tone="danger">Grace over</Pill>}
          {inChair ? <Pill tone="success">In chair</Pill> : <Pill tone="primary">Called</Pill>}
        </div>
      </div>

      <div className="flex items-end justify-between gap-2">
        <div className="min-w-0">
          <p dir="ltr" className="font-heading text-4xl font-extrabold tabular-nums">
            {ticket.token_label}
          </p>
          <p className="truncate text-sm text-muted">
            {contact?.name ?? "—"}
            {ticket.source === "walk_in" ? " · walk-in" : ""}
          </p>
        </div>
        <p className="text-end font-heading text-2xl font-bold tabular-nums" aria-label={inChair ? "Time in chair" : "Time since called"}>
          {clock(elapsed)}
        </p>
      </div>

      {inChair && (
        <div className="progress-track" aria-hidden>
          <div className="progress-bar" style={{ width: `${Math.min(100, (elapsed / (avgMinutes * 60_000)) * 100)}%` }} />
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {!inChair && (
          <button
            type="button"
            className="btn btn-primary btn-sm flex-1"
            disabled={pending}
            onClick={() => run(busyKey, () => startService({ slug, ticketId: ticket.id }))}
          >
            Started
          </button>
        )}
        <button
          type="button"
          className="btn btn-success btn-sm flex-1"
          disabled={pending}
          onClick={() => run(busyKey, () => advanceChair({ slug, chairId: chair.id, expectedTicketId: ticket.id, outcome: "done" }))}
        >
          Done
        </button>
        {!inChair && (
          <button
            type="button"
            className="btn btn-danger btn-sm flex-1"
            disabled={pending}
            onClick={() => run(busyKey, () => advanceChair({ slug, chairId: chair.id, expectedTicketId: ticket.id, outcome: "no_show" }))}
          >
            No-show
          </button>
        )}
        {!inChair && (
          <WhatsAppButton
            href={href}
            sentAt={ticket.turn_alert_at}
            attention={!ticket.turn_alert_at}
            timezone={salon.timezone}
            onSent={() => run(`wa:${ticket.id}`, () => markAlerted({ slug, ticketId: ticket.id, kind: "turn" }))}
          />
        )}
      </div>
    </article>
  );
}

function WaitingRow({
  ticket,
  contact,
  salon,
  now,
  near,
  pendingKey,
  run,
  wa,
}: {
  ticket: Ticket;
  contact: Contact | undefined;
  salon: Salon;
  now: number;
  near: boolean;
  pendingKey: string | null;
  run: Run;
  wa: (ticket: Ticket, kind: AlertKind) => string | null;
}) {
  const [confirmRemove, setConfirmRemove] = useState(false);
  const removing = pendingKey === `remove:${ticket.id}`;
  const waited = Math.max(0, Math.floor((now - Date.parse(ticket.joined_at)) / 60_000));

  return (
    <li className={`card ${near ? "card-warning" : ""} animate-slide-up flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3`}>
      <span dir="ltr" className="w-16 font-heading text-xl font-bold tabular-nums">
        {ticket.token_label}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold">{contact?.name ?? "—"}</p>
        <p className="text-sm text-muted" dir="ltr">
          {contact?.phone ?? "No phone"}
        </p>
      </div>
      <div className="flex flex-col text-sm text-muted">
        <span>
          Joined {formatTime(ticket.joined_at, salon.timezone)} · {waited} min
        </span>
        <span>{ticket.source === "walk_in" ? "Walk-in" : "Online"}</span>
      </div>
      <div className="flex gap-2">
        <WhatsAppButton
          href={wa(ticket, "soon")}
          sentAt={ticket.soon_alert_at}
          attention={near && !ticket.soon_alert_at}
          timezone={salon.timezone}
          onSent={() => run(`wa:${ticket.id}`, () => markAlerted({ slug: salon.slug, ticketId: ticket.id, kind: "soon" }))}
        />
        {confirmRemove ? (
          <>
            <button
              type="button"
              className="btn btn-danger btn-sm"
              disabled={removing}
              onClick={() => run(`remove:${ticket.id}`, () => removeTicket({ slug: salon.slug, ticketId: ticket.id }))}
            >
              {removing ? "Removing…" : "Confirm"}
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setConfirmRemove(false)}>
              Keep
            </button>
          </>
        ) : (
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            aria-label={`Remove ${ticket.token_label}`}
            onClick={() => setConfirmRemove(true)}
          >
            Remove
          </button>
        )}
      </div>
    </li>
  );
}

function WhatsAppButton({
  href,
  sentAt,
  attention,
  timezone,
  onSent,
}: {
  href: string | null;
  sentAt: string | null;
  attention: boolean;
  timezone: string;
  onSent: () => void;
}) {
  if (!href) {
    return (
      <span className="btn btn-ghost btn-sm cursor-not-allowed opacity-55" title="No phone number">
        WhatsApp
      </span>
    );
  }
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      onClick={onSent}
      className={`btn btn-sm ${attention ? "btn-attention" : "btn-success"}`}
      title={sentAt ? `Messaged at ${formatTime(sentAt, timezone)}` : "Send WhatsApp message"}
    >
      {sentAt ? `✓ Sent ${formatTime(sentAt, timezone)}` : "WhatsApp"}
    </a>
  );
}

function formatTime(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat("en-GB", { timeZone, hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
}

function QueueToggle({ open, pending, onChange }: { open: boolean; pending: boolean; onChange: (open: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={open}
      disabled={pending}
      onClick={() => onChange(!open)}
      className={`btn btn-sm ${open ? "btn-success" : "btn-danger"}`}
    >
      <span aria-hidden className={`inline-block h-2.5 w-2.5 rounded-full ${open ? "bg-success" : "bg-danger"}`} />
      {open ? "Queue open" : "Queue closed"}
    </button>
  );
}

function WalkInForm({ slug, pending, run }: { slug: string; pending: boolean; run: Run }) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const nameId = useId();
  const phoneId = useId();

  return (
    <section aria-labelledby="walkin-heading" className="flex flex-col gap-3">
      <h2 id="walkin-heading" className="stat-label">
        Add walk-in
      </h2>
      <form
        className="card flex flex-col gap-3 p-4"
        onSubmit={(e) => {
          e.preventDefault();
          run("walkin", async () => {
            const res = await addWalkIn({ slug, name, phone });
            if (res.ok) {
              setName("");
              setPhone("");
            }
            return res;
          });
        }}
      >
        <label htmlFor={nameId} className="text-sm font-semibold">
          Name
        </label>
        <input id={nameId} required maxLength={40} value={name} onChange={(e) => setName(e.target.value)} className="field" />
        <label htmlFor={phoneId} className="text-sm font-semibold">
          WhatsApp number <span className="font-normal text-muted">(optional)</span>
        </label>
        <input
          id={phoneId}
          type="tel"
          inputMode="tel"
          dir="ltr"
          maxLength={30}
          placeholder="0300 1234567"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          className="field"
        />
        <button type="submit" className="btn btn-primary" disabled={pending || !name.trim()}>
          {pending ? "Adding…" : "Add to queue"}
        </button>
      </form>
    </section>
  );
}
