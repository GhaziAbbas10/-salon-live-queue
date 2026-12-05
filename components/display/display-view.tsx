"use client";

import { useEffect, useState } from "react";
import { LanguageToggle, useT } from "@/components/i18n";
import { SalonLogo } from "@/components/salon-header";
import { Pill } from "@/components/ui";
import type { QueueSnapshot } from "@/lib/live/snapshot";
import { useLiveQueue, useNow } from "@/lib/live/use-live-queue";
import { estimateWaits, formatWait, minutesUntil } from "@/lib/queue/estimate";

const NEXT_COUNT = 5;

export function DisplayView({ initial, qr, joinUrl }: { initial: QueueSnapshot; qr: string; joinUrl: string }) {
  const { t } = useT();
  const { data, status } = useLiveQueue(initial);
  const now = useNow(initial.fetchedAt, 15_000);
  const { salon, chairs, tickets } = data;

  const activeChairs = chairs.filter((c) => c.is_active);
  const waiting = tickets.filter((x) => x.status === "waiting").sort((a, b) => a.token_number - b.token_number);
  const estimate = estimateWaits(chairs, tickets, salon.avg_service_minutes, now);
  const units = { now: t("unitNow"), min: t("unitMin"), h: t("unitH") };
  const newJoinerWait = estimate.nextJoinAt === null ? "—" : formatWait(minutesUntil(estimate.nextJoinAt, now), units);
  const columns = Math.min(Math.max(activeChairs.length, 1), 3);
  const rows = Math.ceil(Math.max(activeChairs.length, 1) / columns);
  // Big enough to read across the room, small enough that "A-127" fits its card.
  const tokenSize = `min(${(19 / columns).toFixed(1)}vw, ${(30 / rows).toFixed(1)}vh)`;

  return (
    <main className="flex h-dvh flex-col gap-[2vh] overflow-hidden p-[2.5vh_2.5vw]">
      <header className="flex items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-4">
          <SalonLogo salon={salon} size={64} />
          <h1 className="truncate font-heading text-[clamp(1.5rem,3vw,3.25rem)] font-extrabold">{salon.name}</h1>
        </div>
        <div className="flex items-center gap-3">
          {!salon.is_queue_open && <Pill tone="danger">{t("queueClosed")}</Pill>}
          {status === "live" ? (
            <Pill tone="success" live>
              {t("liveQueue")}
            </Pill>
          ) : (
            <Pill tone="warning">{t("reconnecting")}</Pill>
          )}
          <LanguageToggle />
          <FullscreenButton label={t("fullscreen")} />
        </div>
      </header>

      <div className="grid min-h-0 flex-1 grid-cols-[2fr_1fr] gap-[2vw]">
        <section aria-labelledby="serving-heading" className="flex min-h-0 flex-col gap-[1.5vh]">
          <h2 id="serving-heading" className="stat-label text-[clamp(0.8rem,1.2vw,1.25rem)]">
            {t("nowServing")}
          </h2>
          <div
            className="grid min-h-0 flex-1 gap-[1.5vw]"
            style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`, gridAutoRows: "minmax(0, 1fr)" }}
          >
            {activeChairs.map((chair) => {
              const ticket = tickets.find(
                (x) => x.chair_id === chair.id && (x.status === "called" || x.status === "in_service"),
              );
              const called = ticket?.status === "called";
              return (
                <article
                  key={chair.id}
                  className={`card ${ticket ? (called ? "card-primary" : "card-success") : ""} flex min-h-0 flex-col items-center justify-center gap-[1vh] p-[2vh_1vw] text-center`}
                >
                  <h3 className="font-heading text-[clamp(1rem,2vw,2.25rem)] font-bold text-muted">{chair.label}</h3>
                  {ticket ? (
                    <>
                      <span
                        key={ticket.id}
                        dir="ltr"
                        className={`animate-slide-up whitespace-nowrap font-heading font-extrabold leading-none tabular-nums ${called ? "text-primary" : "text-fg"}`}
                        style={{ fontSize: tokenSize }}
                      >
                        {ticket.token_label}
                      </span>
                      {called ? (
                        <Pill tone="primary" live>
                          {t("pleaseComeIn")}
                        </Pill>
                      ) : (
                        <Pill tone="success">{t("status_in_service")}</Pill>
                      )}
                    </>
                  ) : (
                    <span className="font-heading text-[clamp(2rem,5vw,6rem)] font-bold text-muted">{t("chairFree")}</span>
                  )}
                </article>
              );
            })}
          </div>
        </section>

        <aside className="flex min-h-0 flex-col gap-[2vh]">
          <div className="grid grid-cols-2 gap-[1vw]">
            <div className="card flex flex-col gap-1 p-[1.5vh_1vw]">
              <span className="stat-label">{t("waitingCount")}</span>
              <span className="font-heading text-[clamp(2rem,4vw,4.5rem)] font-bold leading-none tabular-nums text-warning">
                {waiting.length}
              </span>
            </div>
            <div className="card flex flex-col gap-1 p-[1.5vh_1vw]">
              <span className="stat-label">{t("newJoinerWait")}</span>
              <span className="font-heading text-[clamp(1.25rem,2.4vw,3rem)] font-bold leading-tight">{newJoinerWait}</span>
            </div>
          </div>

          <section aria-labelledby="next-heading" className="card flex min-h-0 flex-col gap-[1vh] p-[1.5vh_1vw]">
            <h2 id="next-heading" className="stat-label">
              {t("nextUp")}
            </h2>
            {waiting.length === 0 ? (
              <p className="text-muted">{t("nobodyNext")}</p>
            ) : (
              <ol className="flex flex-wrap gap-[0.6vw]">
                {waiting.slice(0, NEXT_COUNT).map((x) => (
                  <li
                    key={x.id}
                    dir="ltr"
                    className="animate-slide-up rounded-xl border border-line bg-surface-2 px-[0.8vw] py-[0.6vh] font-heading text-[clamp(1.1rem,2vw,2.25rem)] font-bold tabular-nums"
                  >
                    {x.token_label}
                  </li>
                ))}
              </ol>
            )}
          </section>

          <section className="card flex min-h-0 flex-1 flex-col items-center justify-center gap-[1.2vh] p-[1.5vh_1vw] text-center">
            <h2 className="font-heading text-[clamp(1rem,1.8vw,2rem)] font-bold">
              {salon.is_queue_open ? t("scanToJoin") : t("displayClosed")}
            </h2>
            {salon.is_queue_open && (
              <>
                <div
                  className="aspect-square w-full max-w-[min(100%,34vh)] rounded-xl bg-qr-bg p-2"
                  dangerouslySetInnerHTML={{ __html: qr }}
                />
                <p className="text-[clamp(0.75rem,1vw,1.1rem)] text-muted">
                  {t("orVisit")} <span dir="ltr" className="font-semibold text-fg">{joinUrl.replace(/^https?:\/\//, "")}</span>
                </p>
              </>
            )}
          </section>
        </aside>
      </div>
    </main>
  );
}

function FullscreenButton({ label }: { label: string }) {
  const [isFull, setIsFull] = useState(false);
  useEffect(() => {
    const onChange = () => setIsFull(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);
  if (isFull) return null;
  return (
    <button
      type="button"
      className="btn btn-ghost btn-sm"
      onClick={() => void document.documentElement.requestFullscreen?.().catch(() => {})}
    >
      {label}
    </button>
  );
}
