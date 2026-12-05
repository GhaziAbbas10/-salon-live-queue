"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useState, useTransition } from "react";
import { joinQueue, type JoinError } from "@/app/s/[slug]/actions";
import { useT } from "@/components/i18n";
import { SalonHeader } from "@/components/salon-header";
import { Pill, StatChip } from "@/components/ui";
import { unlockAudio } from "@/lib/client/alerts";
import { savedTicket } from "@/lib/client/storage";
import { ACTIVE_STATUSES, waitingCount } from "@/lib/queue/ahead";
import { estimateWaits, formatWait, minutesUntil } from "@/lib/queue/estimate";
import { serviceDate } from "@/lib/queue/tokens";
import type { QueueSnapshot } from "@/lib/live/snapshot";
import { useLiveQueue, useNow } from "@/lib/live/use-live-queue";

export function JoinView({ initial }: { initial: QueueSnapshot }) {
  const { t } = useT();
  const router = useRouter();
  const { data, status } = useLiveQueue(initial);
  const now = useNow(initial.fetchedAt);
  const { salon, chairs, tickets } = data;

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState<JoinError | null>(null);
  const [pending, startTransition] = useTransition();
  const nameId = useId();
  const phoneId = useId();
  const errorId = useId();

  // Same phone, same day: go straight back to the active ticket.
  useEffect(() => {
    const saved = savedTicket.get(salon.slug);
    if (!saved) return;
    const active = tickets.find((x) => x.id === saved.ticketId && ACTIVE_STATUSES.includes(x.status));
    if (saved.date === serviceDate(new Date(), salon.timezone) && active) {
      router.replace(`/s/${salon.slug}/t/${saved.ticketId}${saved.key ? `?k=${encodeURIComponent(saved.key)}` : ""}`);
    }
    // Only on first load; later snapshots shouldn't bounce the user away.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const activeChairs = chairs.filter((c) => c.is_active);
  const busy = tickets.filter((x) => x.status === "called" || x.status === "in_service").length;
  const waiting = waitingCount(tickets);
  const estimate = estimateWaits(chairs, tickets, salon.avg_service_minutes, now);
  const units = { now: t("unitNow"), min: t("unitMin"), h: t("unitH") };
  const wait = estimate.nextJoinAt === null ? "—" : formatWait(minutesUntil(estimate.nextJoinAt, now), units);
  const full = salon.max_queue !== null && waiting >= salon.max_queue;
  const canJoin = salon.is_queue_open && !full;

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    unlockAudio(); // this tap lets the ticket page play its chime later
    setError(null);
    startTransition(async () => {
      const res = await joinQueue({ slug: salon.slug, name, phone }).catch(() => null);
      if (!res) return setError("generic");
      if (!res.ok) return setError(res.error);
      const prior = savedTicket.get(salon.slug);
      const key = res.key ?? (prior?.ticketId === res.ticketId ? prior.key : null);
      savedTicket.set(salon.slug, {
        ticketId: res.ticketId,
        key,
        date: serviceDate(new Date(), salon.timezone),
      });
      router.push(`/s/${salon.slug}/t/${res.ticketId}${key ? `?k=${encodeURIComponent(key)}` : ""}`);
    });
  }

  return (
    <main className="mx-auto flex w-full max-w-md flex-col gap-5 px-4 pt-5 pb-10">
      <SalonHeader salon={salon} status={status} />

      <section className="flex flex-col gap-2">
        <div className="flex flex-wrap gap-2">
          {salon.is_queue_open ? (
            <Pill tone="success">{t("queueOpen")}</Pill>
          ) : (
            <Pill tone="danger">{t("queueClosed")}</Pill>
          )}
          {full && <Pill tone="danger">{t("full")}</Pill>}
          {salon.is_queue_open && !full && activeChairs.length > 0 && busy >= activeChairs.length && waiting >= 3 && (
            <Pill tone="warning">{t("rushHour")}</Pill>
          )}
        </div>
        <h1 className="font-heading text-3xl font-extrabold leading-tight">{t("joinTitle")}</h1>
        <p className="text-muted">{waiting === 0 && canJoin ? t("nobodyWaiting") : t("joinSubtitle")}</p>
      </section>

      <div className="grid grid-cols-3 gap-2">
        <StatChip label={t("waiting")} value={waiting} tone={waiting > 0 ? "warning" : undefined} />
        <StatChip label={t("estWait")} value={<span className="block whitespace-nowrap text-lg leading-9">{wait}</span>} />
        <StatChip
          label={t("chairs", { busy, total: activeChairs.length })}
          value={busy >= activeChairs.length && activeChairs.length > 0 ? t("full") : activeChairs.length - busy}
          tone={busy >= activeChairs.length ? "danger" : "success"}
        />
      </div>

      {canJoin ? (
        <form onSubmit={onSubmit} className="card flex flex-col gap-4 p-5" noValidate>
          <div className="flex flex-col gap-1.5">
            <label htmlFor={nameId} className="text-sm font-semibold">
              {t("yourName")}
            </label>
            <input
              id={nameId}
              name="name"
              required
              maxLength={40}
              autoComplete="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              aria-invalid={error === "name"}
              aria-describedby={error ? errorId : undefined}
              className="h-12 rounded-xl border border-line bg-surface-2 px-4 text-base text-fg outline-none focus:border-primary focus:ring-2 focus:ring-primary"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor={phoneId} className="text-sm font-semibold">
              {t("whatsappNumber")}
            </label>
            <input
              id={phoneId}
              name="phone"
              type="tel"
              inputMode="tel"
              required
              maxLength={30}
              autoComplete="tel"
              placeholder={t("phonePlaceholder")}
              dir="ltr"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              aria-invalid={error === "phone"}
              aria-describedby={error ? errorId : undefined}
              className="h-12 rounded-xl border border-line bg-surface-2 px-4 text-base text-fg outline-none placeholder:text-muted focus:border-primary focus:ring-2 focus:ring-primary"
            />
          </div>
          {error && (
            <p id={errorId} role="alert" className="text-sm font-semibold text-danger">
              {t(`error_${error}`)}
            </p>
          )}
          <button type="submit" className="btn btn-primary w-full text-lg" disabled={pending}>
            {pending ? t("joining") : t("joinButton")}
          </button>
          <p className="text-xs text-muted">{t("privacyNote")}</p>
        </form>
      ) : (
        <p role="status" className="card card-warning p-5 font-semibold">
          {salon.is_queue_open ? t("error_full") : t("closedMessage")}
        </p>
      )}
    </main>
  );
}
