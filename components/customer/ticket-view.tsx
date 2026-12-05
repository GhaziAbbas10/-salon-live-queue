"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { leaveQueue } from "@/app/s/[slug]/actions";
import { useT } from "@/components/i18n";
import { SalonHeader } from "@/components/salon-header";
import { Pill, QueueRow, StatChip, TokenCard } from "@/components/ui";
import {
  alertCustomer,
  askNotificationPermission,
  canAskNotifications,
  stopFlashTitle,
  unlockAudio,
} from "@/lib/client/alerts";
import { firedAlerts, notifyAsked, savedTicket } from "@/lib/client/storage";
import { activeQueue, aheadOf } from "@/lib/queue/ahead";
import { estimateWaits, formatWait, minutesUntil } from "@/lib/queue/estimate";
import { serviceDate } from "@/lib/queue/tokens";
import type { QueueSnapshot } from "@/lib/live/snapshot";
import { useBrowserValue, useLiveQueue, useNow } from "@/lib/live/use-live-queue";
import type { Ticket } from "@/lib/types";

export function TicketView({
  initial,
  ticketId,
  urlKey,
}: {
  initial: QueueSnapshot;
  ticketId: string;
  urlKey: string | null;
}) {
  const { t } = useT();
  const { data, status, refresh } = useLiveQueue(initial);
  const now = useNow(initial.fetchedAt, 5_000);
  const { salon, chairs, tickets } = data;
  const ticket = tickets.find((x) => x.id === ticketId);

  // Access key: from the link, or saved on this phone when they joined.
  const savedKey = useBrowserValue(() => {
    const saved = savedTicket.get(salon.slug);
    return saved?.ticketId === ticketId ? saved.key : null;
  }, null);
  const key = urlKey ?? savedKey;
  useEffect(() => {
    if (urlKey) savedTicket.set(salon.slug, { ticketId, key: urlKey, date: serviceDate(new Date(), salon.timezone) });
  }, [salon.slug, salon.timezone, ticketId, urlKey]);

  // Any tap on the page unlocks sound for later chimes.
  useEffect(() => {
    const unlock = () => unlockAudio();
    document.addEventListener("pointerdown", unlock, { once: true });
    return () => document.removeEventListener("pointerdown", unlock);
  }, []);

  const ahead = ticket ? aheadOf(tickets, ticket) : 0;
  const estimate = estimateWaits(chairs, tickets, salon.avg_service_minutes, now);
  const units = { now: t("unitNow"), min: t("unitMin"), h: t("unitH") };
  const chairLabel = (id: string | null) => chairs.find((c) => c.id === id)?.label ?? "";
  const soon = ticket?.status === "waiting" && ahead <= salon.notify_when_ahead;
  const called = ticket?.status === "called";

  // Fire each alert once per ticket (remembered across reloads).
  useEffect(() => {
    if (!ticket) return;
    const fired = firedAlerts.get(ticket.id);
    if (called && !fired.turn) {
      firedAlerts.set(ticket.id, { ...fired, turn: true, soon: true });
      const chair = chairLabel(ticket.chair_id);
      alertCustomer({
        title: t("notifyTurnTitle", { token: ticket.token_label }),
        body: t("notifyTurnBody", { chair }),
        tabTitle: t("titleTurn", { token: ticket.token_label }),
      });
    } else if (soon && !fired.soon) {
      firedAlerts.set(ticket.id, { ...fired, soon: true });
      alertCustomer({
        title: t("notifySoonTitle", { token: ticket.token_label }),
        body: t("notifySoonBody"),
        tabTitle: t("notifySoonTitle", { token: ticket.token_label }),
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ticket?.id, called, soon]);

  useEffect(() => stopFlashTitle, []);

  // Full-screen "your turn" overlay until dismissed.
  const [turnDismissed, setTurnDismissed] = useState(false);

  // One-time prompt to allow notifications, shown right after joining.
  const canAsk = useBrowserValue(() => canAskNotifications() && !notifyAsked.get(), false);
  const [notifyHandled, setNotifyHandled] = useState(false);
  const showNotifyPrompt = canAsk && !notifyHandled;
  function closeNotifyPrompt() {
    notifyAsked.set();
    setNotifyHandled(true);
  }
  async function onAllowNotifications() {
    closeNotifyPrompt();
    await askNotificationPermission();
  }

  if (!ticket) {
    return (
      <Shell salon={salon} status={status}>
        <p className="card p-5">{t("ticketExpired")}</p>
        <JoinAgain slug={salon.slug} />
      </Shell>
    );
  }

  const waitMinutes = minutesUntil(estimate.startAt[ticket.id], now);
  const queue = activeQueue(tickets);
  const statusLine = {
    waiting: t("ticketWaiting"),
    called: t("ticketCalled", { chair: chairLabel(ticket.chair_id) }),
    in_service: t("ticketInService"),
    done: t("ticketDone"),
    no_show: t("ticketNoShow"),
    cancelled: t("ticketCancelled"),
  }[ticket.status];
  const finished = ticket.status === "done" || ticket.status === "no_show" || ticket.status === "cancelled";

  return (
    <Shell salon={salon} status={status}>
      {called && !turnDismissed && (
        <TurnOverlay
          token={ticket.token_label}
          chair={chairLabel(ticket.chair_id)}
          onDismiss={() => {
            setTurnDismissed(true);
            stopFlashTitle();
          }}
        />
      )}

      <TokenCard token={ticket.token_label} caption={t("yourToken")}>
        <span className="text-base font-semibold">{statusLine}</span>
      </TokenCard>

      {soon && (
        <div role="status" className="card card-warning flex flex-col gap-1 p-4">
          <span className="font-heading text-lg font-bold text-warning">{t("getReadyTitle")}</span>
          <span>{ahead === 0 ? t("getReadyNext") : t("getReadyBody", { ahead })}</span>
        </div>
      )}

      {ticket.status === "waiting" && (
        <div className="grid grid-cols-2 gap-3">
          <StatChip
            label={t("aheadOfYou")}
            value={
              <span key={ahead} className="animate-slide-up inline-block">
                {ahead}
              </span>
            }
          />
          <StatChip label={t("waitTime")} value={formatWait(waitMinutes, units)} tone="warning" />
        </div>
      )}

      {showNotifyPrompt && ticket.status === "waiting" && (
        <div className="card flex flex-col gap-3 p-4">
          <div>
            <p className="font-semibold">{t("alertsTitle")}</p>
            <p className="text-sm text-muted">{t("alertsBody")}</p>
          </div>
          <div className="flex gap-2">
            <button type="button" className="btn btn-primary flex-1" onClick={onAllowNotifications}>
              {t("alertsAllow")}
            </button>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={closeNotifyPrompt}
            >
              {t("alertsLater")}
            </button>
          </div>
        </div>
      )}

      {finished ? (
        <JoinAgain slug={salon.slug} />
      ) : (
        <section className="flex flex-col gap-2" aria-labelledby="queue-heading">
          <h2 id="queue-heading" className="stat-label">
            {t("queueList")}
          </h2>
          <ol className="flex flex-col gap-2">
            {queue.map((row) => (
              <QueueListRow
                key={row.id}
                row={row}
                isYou={row.id === ticket.id}
                chair={chairLabel(row.chair_id)}
                progress={serviceProgress(row, estimate.avgMinutes, now)}
              />
            ))}
          </ol>
        </section>
      )}

      {ticket.status === "waiting" && key && <LeaveButton slug={salon.slug} ticketId={ticket.id} accessKey={key} onLeft={refresh} />}
    </Shell>
  );
}

function serviceProgress(row: Ticket, avgMinutes: number, now: number): number | undefined {
  if (row.status !== "in_service" || !row.started_at) return undefined;
  return (now - Date.parse(row.started_at)) / (avgMinutes * 60_000);
}

function QueueListRow({ row, isYou, chair, progress }: { row: Ticket; isYou: boolean; chair: string; progress?: number }) {
  const { t } = useT();
  const atChair = row.status === "called" || row.status === "in_service";
  const statusText = (
    <span className={atChair ? "text-success" : undefined}>
      {t(`status_${row.status}`)}
      {atChair && chair ? ` · ${chair}` : ""}
    </span>
  );
  return (
    <QueueRow
      token={row.token_label}
      status={statusText}
      variant={isYou ? "you" : atChair ? "in-chair" : "default"}
      badge={isYou ? <Pill tone="primary">{t("you")}</Pill> : undefined}
      progress={progress}
    />
  );
}

function Shell({
  salon,
  status,
  children,
}: {
  salon: QueueSnapshot["salon"];
  status: "live" | "reconnecting";
  children: React.ReactNode;
}) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-col gap-4 px-4 pt-5 pb-10">
      <SalonHeader salon={salon} status={status} />
      {children}
    </main>
  );
}

function JoinAgain({ slug }: { slug: string }) {
  const { t } = useT();
  return (
    <Link href={`/s/${slug}`} className="btn btn-primary w-full" onClick={() => savedTicket.clear(slug)}>
      {t("joinAgain")}
    </Link>
  );
}

function TurnOverlay({ token, chair, onDismiss }: { token: string; chair: string; onDismiss: () => void }) {
  const { t } = useT();
  const buttonRef = useRef<HTMLButtonElement>(null);
  useEffect(() => buttonRef.current?.focus(), []);
  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="turn-title"
      aria-describedby="turn-body"
      className="token-card fixed inset-0 z-50 flex flex-col items-center justify-center gap-6 rounded-none p-6 text-center"
    >
      <span className="text-sm font-bold uppercase tracking-[0.2em] opacity-90">{t("yourTurnTitle")}</span>
      <span dir="ltr" className="font-heading text-8xl font-extrabold leading-none tabular-nums">
        {token}
      </span>
      <div id="turn-body" className="flex flex-col gap-1">
        <h1 id="turn-title" className="font-heading text-3xl font-bold">
          {t("yourTurnBody")}
        </h1>
        {chair && <p className="text-2xl font-semibold">{t("yourTurnChair", { chair })}</p>}
      </div>
      <button
        ref={buttonRef}
        type="button"
        onClick={onDismiss}
        className="btn mt-4 min-w-56 border-2 border-current bg-transparent text-on-token"
      >
        {t("imComing")}
      </button>
    </div>
  );
}

function LeaveButton({
  slug,
  ticketId,
  accessKey,
  onLeft,
}: {
  slug: string;
  ticketId: string;
  accessKey: string;
  onLeft: () => void;
}) {
  const { t } = useT();
  const [confirming, setConfirming] = useState(false);
  const [failed, setFailed] = useState(false);
  const [pending, startTransition] = useTransition();

  if (!confirming) {
    return (
      <button type="button" className="btn btn-ghost w-full" onClick={() => setConfirming(true)}>
        {t("leaveQueue")}
      </button>
    );
  }
  return (
    <div className="card flex flex-col gap-3 p-4">
      <p className="font-semibold">{t("leaveConfirm")}</p>
      {failed && (
        <p role="alert" className="text-sm text-danger">
          {t("error_generic")}
        </p>
      )}
      <div className="flex gap-2">
        <button
          type="button"
          className="btn flex-1 border border-danger text-danger"
          disabled={pending}
          onClick={() =>
            startTransition(async () => {
              const res = await leaveQueue({ slug, ticketId, key: accessKey }).catch(() => null);
              if (res?.ok || res?.error === "not_waiting") {
                setConfirming(false);
                onLeft();
              } else {
                setFailed(true);
              }
            })
          }
        >
          {pending ? t("leaving") : t("leaveYes")}
        </button>
        <button type="button" className="btn btn-ghost flex-1" onClick={() => setConfirming(false)}>
          {t("leaveNo")}
        </button>
      </div>
    </div>
  );
}
