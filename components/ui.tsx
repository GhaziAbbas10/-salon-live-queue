import type { ReactNode } from "react";

export type Tone = "success" | "warning" | "danger" | "accent" | "muted" | "primary";

const TONE_TEXT: Record<Tone, string> = {
  success: "text-success",
  warning: "text-warning",
  danger: "text-danger",
  accent: "text-accent",
  muted: "text-muted",
  // Small text on dark surfaces needs the brighter accent colour for contrast.
  primary: "text-accent",
};

/** "● LIVE QUEUE" style badge. */
export function Pill({ tone = "accent", live = false, children }: { tone?: Tone; live?: boolean; children: ReactNode }) {
  return <span className={`pill ${live ? "pill-live" : ""} ${TONE_TEXT[tone]}`}>{children}</span>;
}

/** Small uppercase label above a big number. */
export function StatChip({ label, value, tone }: { label: ReactNode; value: ReactNode; tone?: Tone }) {
  return (
    <div className="card flex flex-col gap-1 px-4 py-3">
      <span className="stat-label">{label}</span>
      <span className={`font-heading text-3xl font-bold tabular-nums ${tone ? TONE_TEXT[tone] : "text-fg"}`}>
        {value}
      </span>
    </div>
  );
}

/** The big gradient token card ("A-27"). */
export function TokenCard({ token, caption, children }: { token: string; caption?: ReactNode; children?: ReactNode }) {
  return (
    <div className="token-card flex flex-col items-center gap-2 px-6 py-8 text-center">
      {caption && <span className="text-xs font-bold uppercase tracking-[0.18em] opacity-85">{caption}</span>}
      <span dir="ltr" className="font-heading text-7xl font-extrabold leading-none tracking-tight tabular-nums sm:text-8xl">
        {token}
      </span>
      {children}
    </div>
  );
}

export type QueueRowVariant = "default" | "in-chair" | "you";

/** One row in a queue list. */
export function QueueRow({
  token,
  status,
  variant = "default",
  badge,
  progress,
}: {
  token: string;
  status: ReactNode;
  variant?: QueueRowVariant;
  badge?: ReactNode;
  /** 0..1, shown as a thin progress bar for the in-chair row. */
  progress?: number;
}) {
  const outline = variant === "in-chair" ? "card-success" : variant === "you" ? "card-primary" : "";
  return (
    <li className={`card ${outline} animate-slide-up flex flex-col gap-2 px-4 py-3`}>
      <div className="flex items-center justify-between gap-3">
        <span dir="ltr" className="font-heading text-xl font-bold tabular-nums">
          {token}
        </span>
        <div className="flex items-center gap-2 text-sm text-muted">
          {status}
          {badge}
        </div>
      </div>
      {progress !== undefined && (
        <div className="progress-track" aria-hidden>
          <div className="progress-bar" style={{ width: `${Math.round(Math.min(1, Math.max(0, progress)) * 100)}%` }} />
        </div>
      )}
    </li>
  );
}
