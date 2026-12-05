"use client";

import Link from "next/link";
import { useId, useState } from "react";
import {
  addChair,
  resetPin,
  updateChair,
  updateSalon,
  type SalonSettings,
} from "@/app/owner/actions";
import { DEFAULT_TEMPLATES } from "@/lib/notify/templates";
import type { Chair, Salon } from "@/lib/types";
import { Field, Section, Status, useOwnerAction } from "./owner-ui";
import { SalonLinks } from "./salon-links";
import { ThemeEditor } from "./theme-editor";

export function SalonEditor({ salon, chairs, appUrl }: { salon: Salon; chairs: Chair[]; appUrl: string }) {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link href="/owner" className="text-sm text-muted underline underline-offset-4">
            ← All salons
          </Link>
          <h1 className="font-heading text-2xl font-bold">{salon.name}</h1>
        </div>
      </header>

      <Section title="Links">
        <SalonLinks appUrl={appUrl} slug={salon.slug} />
      </Section>

      <ThemeEditor salon={salon} />

      <div className="grid gap-6 lg:grid-cols-2">
        <ChairsEditor salonId={salon.id} chairs={chairs} />
        <PinForm salonId={salon.id} />
      </div>

      <SettingsForm salon={salon} />
    </main>
  );
}

function SettingsForm({ salon }: { salon: Salon }) {
  const { pending, message, run } = useOwnerAction();
  const [s, setS] = useState({
    name: salon.name,
    slug: salon.slug,
    address: salon.address ?? "",
    timezone: salon.timezone,
    token_prefix: salon.token_prefix,
    avg_service_minutes: String(salon.avg_service_minutes),
    notify_when_ahead: String(salon.notify_when_ahead),
    no_show_grace_minutes: String(salon.no_show_grace_minutes),
    max_queue: salon.max_queue === null ? "" : String(salon.max_queue),
    default_language: salon.default_language,
    wa_template_soon: salon.wa_template_soon ?? "",
    wa_template_turn: salon.wa_template_turn ?? "",
  });
  const set = (key: keyof typeof s) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setS((prev) => ({ ...prev, [key]: e.target.value }));
  const ids = {
    name: useId(),
    slug: useId(),
    address: useId(),
    timezone: useId(),
    prefix: useId(),
    avg: useId(),
    ahead: useId(),
    grace: useId(),
    max: useId(),
    lang: useId(),
    soon: useId(),
    turn: useId(),
  };
  const defaults = DEFAULT_TEMPLATES[s.default_language as "en" | "ur"] ?? DEFAULT_TEMPLATES.en;

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const settings: SalonSettings = {
      ...s,
      default_language: s.default_language as "en" | "ur",
      avg_service_minutes: Number(s.avg_service_minutes),
      notify_when_ahead: Number(s.notify_when_ahead),
      no_show_grace_minutes: Number(s.no_show_grace_minutes),
      max_queue: s.max_queue.trim() ? Number(s.max_queue) : null,
    };
    run(() => updateSalon({ id: salon.id, settings }), "Settings saved.");
  }

  return (
    <form onSubmit={onSubmit}>
      <Section title="Salon & queue settings">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id={ids.name} label="Salon name">
            <input id={ids.name} required maxLength={80} value={s.name} onChange={set("name")} className="field" />
          </Field>
          <Field id={ids.slug} label="Slug" hint="Changing it changes every link and QR code, and logs staff out.">
            <input id={ids.slug} required dir="ltr" maxLength={40} value={s.slug} onChange={set("slug")} className="field" />
          </Field>
          <Field id={ids.address} label="Address (optional)">
            <input id={ids.address} maxLength={160} value={s.address} onChange={set("address")} className="field" />
          </Field>
          <Field id={ids.timezone} label="Time zone" hint="Tokens restart at midnight in this time zone.">
            <input id={ids.timezone} required dir="ltr" value={s.timezone} onChange={set("timezone")} className="field" />
          </Field>
          <Field id={ids.prefix} label="Token prefix" hint={`Tokens look like ${s.token_prefix || "A"}-27`}>
            <input id={ids.prefix} required maxLength={3} value={s.token_prefix} onChange={set("token_prefix")} className="field uppercase" />
          </Field>
          <Field id={ids.avg} label="Average service (minutes)" hint="Used for wait estimates until 3 services are done today.">
            <input id={ids.avg} type="number" min={1} max={480} required value={s.avg_service_minutes} onChange={set("avg_service_minutes")} className="field" />
          </Field>
          <Field id={ids.ahead} label="Alert when N ahead" hint="“Get ready” alert and highlighted WhatsApp button.">
            <input id={ids.ahead} type="number" min={0} max={50} required value={s.notify_when_ahead} onChange={set("notify_when_ahead")} className="field" />
          </Field>
          <Field id={ids.grace} label="No-show grace (minutes)" hint="Chair card shows “Grace over” after this.">
            <input id={ids.grace} type="number" min={0} max={120} required value={s.no_show_grace_minutes} onChange={set("no_show_grace_minutes")} className="field" />
          </Field>
          <Field id={ids.max} label="Max queue (optional)" hint="Online joins are refused when this many are waiting.">
            <input id={ids.max} type="number" min={1} max={1000} value={s.max_queue} onChange={set("max_queue")} className="field" />
          </Field>
          <Field id={ids.lang} label="Default language">
            <select id={ids.lang} value={s.default_language} onChange={set("default_language")} className="field">
              <option value="en">English</option>
              <option value="ur">اردو (Urdu)</option>
            </select>
          </Field>
        </div>

        <div className="flex flex-col gap-4">
          <p className="text-sm text-muted">
            WhatsApp messages. Placeholders: <code dir="ltr">{"{name} {token} {salon} {chair} {link}"}</code>. Leave empty
            to use the default shown.
          </p>
          <Field id={ids.soon} label="“Coming up soon” message">
            <textarea
              id={ids.soon}
              rows={3}
              maxLength={600}
              placeholder={defaults.soon}
              value={s.wa_template_soon}
              onChange={set("wa_template_soon")}
              className="field h-auto py-3"
            />
          </Field>
          <Field id={ids.turn} label="“Your turn” message">
            <textarea
              id={ids.turn}
              rows={2}
              maxLength={600}
              placeholder={defaults.turn}
              value={s.wa_template_turn}
              onChange={set("wa_template_turn")}
              className="field h-auto py-3"
            />
          </Field>
        </div>

        <div className="flex items-center gap-4">
          <button type="submit" className="btn btn-primary" disabled={pending}>
            {pending ? "Saving…" : "Save settings"}
          </button>
          <Status message={message} />
        </div>
      </Section>
    </form>
  );
}

function PinForm({ salonId }: { salonId: string }) {
  const { pending, message, run } = useOwnerAction();
  const [pin, setPin] = useState("");
  const pinId = useId();
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        run(() => resetPin({ id: salonId, pin }), "PIN updated. Tell the staff the new PIN.", () => setPin(""));
      }}
    >
      <Section title="Staff PIN">
        <Field id={pinId} label="New 6-digit PIN" hint="Staff already logged in stay logged in until their session ends (12 h).">
          <input
            id={pinId}
            required
            inputMode="numeric"
            autoComplete="off"
            maxLength={6}
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
            className="field tracking-[0.3em]"
          />
        </Field>
        <div className="flex items-center gap-4">
          <button type="submit" className="btn btn-primary" disabled={pending || pin.length !== 6}>
            {pending ? "Saving…" : "Reset PIN"}
          </button>
          <Status message={message} />
        </div>
      </Section>
    </form>
  );
}

function ChairsEditor({ salonId, chairs }: { salonId: string; chairs: Chair[] }) {
  const { pending, message, run } = useOwnerAction();
  const [newLabel, setNewLabel] = useState(`Chair ${chairs.length + 1}`);
  const newId = useId();

  return (
    <Section title="Chairs">
      <ul className="flex flex-col gap-2">
        {chairs.map((chair) => (
          <ChairRow key={`${chair.id}:${chair.label}:${chair.is_active}`} chair={chair} pending={pending} run={run} />
        ))}
      </ul>
      <form
        className="flex items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          run(() => addChair({ salonId, label: newLabel }), "Chair added.", () => setNewLabel(`Chair ${chairs.length + 2}`));
        }}
      >
        <div className="flex flex-1 flex-col gap-1.5">
          <label htmlFor={newId} className="text-sm font-semibold">
            New chair
          </label>
          <input id={newId} required maxLength={40} value={newLabel} onChange={(e) => setNewLabel(e.target.value)} className="field" />
        </div>
        <button type="submit" className="btn btn-primary" disabled={pending}>
          Add
        </button>
      </form>
      <Status message={message} />
    </Section>
  );
}

function ChairRow({
  chair,
  pending,
  run,
}: {
  chair: Chair;
  pending: boolean;
  run: ReturnType<typeof useOwnerAction>["run"];
}) {
  const [label, setLabel] = useState(chair.label);
  const labelId = useId();
  return (
    <li className="flex items-center gap-2">
      <label htmlFor={labelId} className="sr-only">
        Chair label
      </label>
      <input
        id={labelId}
        maxLength={40}
        value={label}
        onChange={(e) => setLabel(e.target.value)}
        className={`field min-w-0 flex-1 ${chair.is_active ? "" : "opacity-60"}`}
      />
      <button
        type="button"
        className="btn btn-ghost btn-sm"
        disabled={pending || label === chair.label || !label.trim()}
        onClick={() => run(() => updateChair({ chairId: chair.id, label, isActive: chair.is_active }), "Chair renamed.")}
      >
        Rename
      </button>
      <button
        type="button"
        className={`btn btn-sm ${chair.is_active ? "btn-danger" : "btn-success"}`}
        disabled={pending}
        onClick={() =>
          run(
            () => updateChair({ chairId: chair.id, label: chair.label, isActive: !chair.is_active }),
            chair.is_active ? "Chair disabled." : "Chair enabled.",
          )
        }
      >
        {chair.is_active ? "Disable" : "Enable"}
      </button>
    </li>
  );
}

