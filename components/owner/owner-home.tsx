"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { createSalon, logoutOwner } from "@/app/owner/actions";
import { SalonLogo } from "@/components/salon-header";
import { Pill } from "@/components/ui";
import { Field } from "./owner-ui";
import { SalonLinks } from "./salon-links";

type SalonRow = {
  id: string;
  slug: string;
  name: string;
  is_demo: boolean;
  is_queue_open: boolean;
  logo_url: string | null;
};

export function OwnerHome({ salons, appUrl }: { salons: SalonRow[]; appUrl: string }) {
  const router = useRouter();
  const [, startTransition] = useTransition();

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-6">
      <header className="flex items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold">Owner console</h1>
          <p className="text-sm text-muted">
            {salons.length} salon{salons.length === 1 ? "" : "s"}
          </p>
        </div>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={() =>
            startTransition(async () => {
              await logoutOwner();
              router.refresh();
            })
          }
        >
          Log out
        </button>
      </header>

      <NewSalonForm />

      <section aria-labelledby="salons-heading" className="flex flex-col gap-3">
        <h2 id="salons-heading" className="stat-label">
          Salons
        </h2>
        <ul className="grid gap-3 md:grid-cols-2">
          {salons.map((salon) => (
            <li key={salon.id} className="card flex flex-col gap-4 p-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <SalonLogo salon={salon} />
                  <div className="min-w-0">
                    <p className="truncate font-heading text-lg font-bold">{salon.name}</p>
                    <p className="text-sm text-muted" dir="ltr">
                      /s/{salon.slug}
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  {salon.is_demo && <Pill tone="accent">Demo</Pill>}
                  <Pill tone={salon.is_queue_open ? "success" : "danger"}>{salon.is_queue_open ? "Open" : "Closed"}</Pill>
                </div>
              </div>
              <SalonLinks appUrl={appUrl} slug={salon.slug} />
              <Link href={`/owner/s/${salon.id}`} className="btn btn-primary btn-sm">
                Edit salon
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}

function NewSalonForm() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [pin, setPin] = useState("");
  const [chairs, setChairs] = useState(3);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const ids = { name: useId(), slug: useId(), pin: useId(), chairs: useId() };

  if (!open) {
    return (
      <button type="button" className="btn btn-primary self-start" onClick={() => setOpen(true)}>
        + New salon
      </button>
    );
  }

  return (
    <form
      className="card flex flex-col gap-4 p-5"
      onSubmit={(e) => {
        e.preventDefault();
        setError(null);
        startTransition(async () => {
          const res = await createSalon({ name, slug, pin, chairs }).catch(() => null);
          if (res?.ok && res.data) router.push(`/owner/s/${res.data.id}`);
          else setError(res && !res.ok ? res.error : "Something went wrong. Please try again.");
        });
      }}
    >
      <h2 className="font-heading text-lg font-bold">New salon</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id={ids.name} label="Salon name">
          <input
            id={ids.name}
            required
            maxLength={80}
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (!slugTouched) setSlug(slugify(e.target.value));
            }}
            className="field"
          />
        </Field>
        <Field id={ids.slug} label="Slug (in the link)" hint={`/s/${slug || "your-salon"}`}>
          <input
            id={ids.slug}
            required
            dir="ltr"
            maxLength={40}
            value={slug}
            onChange={(e) => {
              setSlugTouched(true);
              setSlug(e.target.value.toLowerCase());
            }}
            className="field"
          />
        </Field>
        <Field id={ids.pin} label="Staff PIN (6 digits)">
          <input
            id={ids.pin}
            required
            inputMode="numeric"
            autoComplete="off"
            maxLength={6}
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
            className="field tracking-[0.3em]"
          />
        </Field>
        <Field id={ids.chairs} label="Number of chairs">
          <input
            id={ids.chairs}
            type="number"
            min={1}
            max={20}
            value={chairs}
            onChange={(e) => setChairs(Number(e.target.value))}
            className="field"
          />
        </Field>
      </div>
      {error && (
        <p role="alert" className="text-sm font-semibold text-danger">
          {error}
        </p>
      )}
      <div className="flex gap-2">
        <button type="submit" className="btn btn-primary" disabled={pending}>
          {pending ? "Creating…" : "Create salon"}
        </button>
        <button type="button" className="btn btn-ghost" onClick={() => setOpen(false)}>
          Cancel
        </button>
      </div>
    </form>
  );
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
}
