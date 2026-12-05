"use client";

import { LanguageToggle, useT } from "@/components/i18n";
import { Pill } from "@/components/ui";
import type { LiveStatus } from "@/lib/live/use-live-queue";
import type { Salon } from "@/lib/types";

export function SalonLogo({ salon, size = 40 }: { salon: Pick<Salon, "name" | "logo_url">; size?: number }) {
  if (salon.logo_url) {
    return (
      // Logos come from Supabase Storage; a plain img avoids image-domain config per project.
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={salon.logo_url}
        alt=""
        width={size}
        height={size}
        className="shrink-0 rounded-full object-cover"
        style={{ width: size, height: size }}
      />
    );
  }
  return (
    <span
      aria-hidden
      className="flex shrink-0 items-center justify-center rounded-full bg-primary font-heading font-bold text-on-primary"
      style={{ width: size, height: size, fontSize: size * 0.45 }}
    >
      {salon.name.trim().charAt(0).toUpperCase()}
    </span>
  );
}

export function SalonHeader({ salon, status }: { salon: Salon; status: LiveStatus }) {
  const { t } = useT();
  return (
    <header className="flex items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-3">
        <SalonLogo salon={salon} />
        <span className="truncate font-heading text-lg font-bold">{salon.name}</span>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {status === "live" ? (
          <Pill tone="success" live>
            {t("live")}
          </Pill>
        ) : (
          <span role="status">
            <Pill tone="warning">{t("reconnecting")}</Pill>
          </span>
        )}
        <LanguageToggle />
      </div>
    </header>
  );
}
