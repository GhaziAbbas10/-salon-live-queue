"use client";

import { useId, useRef, useState } from "react";
import { removeLogo, saveTheme, uploadLogo } from "@/app/owner/actions";
import { SalonLogo } from "@/components/salon-header";
import { Pill, QueueRow, StatChip, TokenCard } from "@/components/ui";
import { PRESET_IDS, PRESET_LABELS, type ColorKey } from "@/lib/theme/presets";
import { parseSalonTheme, resolveTheme, themeToCssVars, type SalonTheme } from "@/lib/theme/resolve";
import type { Salon } from "@/lib/types";
import { Section, Status, useOwnerAction } from "./owner-ui";

/** Colours offered as pickers (the rest follow the preset). */
const EDITABLE: { key: ColorKey; label: string }[] = [
  { key: "bg", label: "Background" },
  { key: "bg2", label: "Background (bottom)" },
  { key: "surface", label: "Cards" },
  { key: "surface2", label: "Inputs" },
  { key: "text", label: "Text" },
  { key: "muted", label: "Muted text" },
  { key: "primary", label: "Buttons" },
  { key: "accent", label: "Glow / outlines" },
  { key: "success", label: "Live / in chair" },
  { key: "warning", label: "Waiting / warnings" },
  { key: "danger", label: "Full / errors" },
  { key: "tokenFrom", label: "Token card (top)" },
  { key: "tokenTo", label: "Token card (bottom)" },
];

/** <input type="color"> needs #rrggbb; anything else shows black until changed. */
function toHex6(value: string): string {
  if (/^#[0-9a-f]{6}$/i.test(value)) return value;
  if (/^#[0-9a-f]{3}$/i.test(value)) return `#${[...value.slice(1)].map((c) => c + c).join("")}`;
  if (/^#[0-9a-f]{8}$/i.test(value)) return value.slice(0, 7);
  return "#000000";
}

export function ThemeEditor({ salon }: { salon: Salon }) {
  const [draft, setDraft] = useState<SalonTheme>(() => parseSalonTheme(salon.theme));
  const { pending, message, run } = useOwnerAction();
  const resolved = resolveTheme(draft, salon.slug);
  const update = (patch: Partial<SalonTheme>) => setDraft((d) => ({ ...d, ...patch }));
  const setColor = (key: ColorKey, value: string) => setDraft((d) => ({ ...d, colors: { ...d.colors, [key]: value } }));
  const ids = { brand: useId(), radius: useId(), glow: useId() };

  return (
    <Section title="Branding">
      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="flex flex-col gap-5">
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-sm font-semibold">Preset</legend>
            <div className="flex flex-wrap gap-2">
              {PRESET_IDS.map((id) => (
                <label
                  key={id}
                  className={`btn btn-sm cursor-pointer ${draft.preset === id ? "btn-primary" : "btn-ghost"}`}
                >
                  <input
                    type="radio"
                    name="preset"
                    value={id}
                    checked={draft.preset === id}
                    onChange={() => update({ preset: id })}
                    className="sr-only"
                  />
                  {PRESET_LABELS[id]}
                </label>
              ))}
            </div>
          </fieldset>

          <div className="flex flex-wrap items-end gap-3">
            <div className="flex flex-col gap-1.5">
              <label htmlFor={ids.brand} className="text-sm font-semibold">
                Brand colour
              </label>
              <input
                id={ids.brand}
                type="color"
                value={toHex6(draft.brand ?? resolved.colors.primary)}
                onChange={(e) => update({ brand: e.target.value })}
                className="h-12 w-20 cursor-pointer rounded-lg border border-line bg-surface-2 p-1"
              />
            </div>
            <p className="max-w-xs text-xs text-muted">
              Sets buttons, outlines and the token card in one go. Fine-tune single colours below.
            </p>
            {draft.brand && (
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => update({ brand: undefined })}>
                Use preset colour
              </button>
            )}
          </div>

          <details className="flex flex-col gap-3">
            <summary className="cursor-pointer text-sm font-semibold">Individual colours</summary>
            <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {EDITABLE.map(({ key, label }) => (
                <ColorField
                  key={key}
                  label={label}
                  value={toHex6(resolved.colors[key])}
                  overridden={Boolean(draft.colors?.[key])}
                  onChange={(v) => setColor(key, v)}
                />
              ))}
            </div>
            {draft.colors && Object.keys(draft.colors).length > 0 && (
              <button type="button" className="btn btn-ghost btn-sm mt-3 self-start" onClick={() => update({ colors: undefined })}>
                Reset individual colours
              </button>
            )}
          </details>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <label htmlFor={ids.radius} className="text-sm font-semibold">
                Corner radius: {resolved.radius}px
              </label>
              <input
                id={ids.radius}
                type="range"
                min={0}
                max={32}
                value={resolved.radius}
                onChange={(e) => update({ radius: Number(e.target.value) })}
                className="accent-primary"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor={ids.glow} className="text-sm font-semibold">
                Glow: {Math.round(resolved.glow * 100)}%
              </label>
              <input
                id={ids.glow}
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={resolved.glow}
                onChange={(e) => update({ glow: Number(e.target.value) })}
                className="accent-primary"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              className="btn btn-primary"
              disabled={pending}
              onClick={() => run(() => saveTheme({ id: salon.id, theme: draft }), "Theme saved.")}
            >
              {pending ? "Saving…" : "Save theme"}
            </button>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => setDraft(parseSalonTheme(salon.theme))}
            >
              Undo changes
            </button>
            <Status message={message} />
          </div>

          <LogoUpload salon={salon} />
        </div>

        <ThemePreview salon={salon} theme={draft} />
      </div>
    </Section>
  );
}

function ColorField({
  label,
  value,
  overridden,
  onChange,
}: {
  label: string;
  value: string;
  overridden: boolean;
  onChange: (value: string) => void;
}) {
  const id = useId();
  return (
    <div className="flex items-center gap-2">
      <input
        id={id}
        type="color"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-9 w-12 shrink-0 cursor-pointer rounded-md border border-line bg-surface-2 p-0.5"
      />
      <label htmlFor={id} className={`text-xs ${overridden ? "font-bold text-fg" : "text-muted"}`}>
        {label}
      </label>
    </div>
  );
}

function ThemePreview({ salon, theme }: { salon: Salon; theme: SalonTheme }) {
  const vars = themeToCssVars(resolveTheme(theme, salon.slug), salon.logo_url);
  const p = salon.token_prefix;
  return (
    <div className="flex flex-col gap-2">
      <span className="stat-label">Preview</span>
      <div aria-hidden className="app-bg overflow-hidden rounded-[28px] border-4 border-line p-3" style={vars}>
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <SalonLogo salon={salon} size={28} />
              <span className="truncate font-heading text-sm font-bold">{salon.name}</span>
            </div>
            <Pill tone="success" live>
              Live
            </Pill>
          </div>
          <TokenCard token={`${p}-27`} caption="Your token">
            <span className="text-xs font-semibold">You&apos;re in the queue</span>
          </TokenCard>
          <div className="grid grid-cols-2 gap-2">
            <StatChip label="Ahead of you" value={3} />
            <StatChip label="Wait time" value="~25m" tone="warning" />
          </div>
          <ol className="flex flex-col gap-2">
            <QueueRow token={`${p}-24`} status={<span className="text-success">In chair</span>} variant="in-chair" progress={0.6} />
            <QueueRow token={`${p}-25`} status="Waiting" />
            <QueueRow token={`${p}-27`} status="Waiting" variant="you" badge={<Pill tone="primary">You</Pill>} />
          </ol>
          <span className="btn btn-primary w-full">Join queue</span>
        </div>
      </div>
    </div>
  );
}

function LogoUpload({ salon }: { salon: Salon }) {
  const { pending, message, run } = useOwnerAction();
  const fileRef = useRef<HTMLInputElement>(null);
  const fileId = useId();

  return (
    <div className="flex flex-col gap-3 border-t border-line pt-5">
      <span className="text-sm font-semibold">Logo</span>
      <div className="flex flex-wrap items-center gap-3">
        <SalonLogo salon={salon} size={56} />
        <form
          className="flex flex-wrap items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const file = fileRef.current?.files?.[0];
            if (!file) return;
            const data = new FormData();
            data.set("salonId", salon.id);
            data.set("logo", file);
            run(() => uploadLogo(data), "Logo uploaded.", () => {
              if (fileRef.current) fileRef.current.value = "";
            });
          }}
        >
          <label htmlFor={fileId} className="sr-only">
            Logo image
          </label>
          <input
            id={fileId}
            ref={fileRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="max-w-56 text-sm text-muted file:mr-3 file:rounded-lg file:border file:border-line file:bg-surface-2 file:px-3 file:py-2 file:text-fg"
          />
          <button type="submit" className="btn btn-primary btn-sm" disabled={pending}>
            {pending ? "Uploading…" : "Upload"}
          </button>
        </form>
        {salon.logo_url && (
          <button
            type="button"
            className="btn btn-danger btn-sm"
            disabled={pending}
            onClick={() => run(() => removeLogo({ id: salon.id }), "Logo removed.")}
          >
            Remove logo
          </button>
        )}
      </div>
      <p className="text-xs text-muted">Square PNG, JPG or WebP, up to 1 MB. Shown round on every page and on the poster.</p>
      <Status message={message} />
    </div>
  );
}
