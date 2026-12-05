"use client";

import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { loginStaff } from "@/app/s/[slug]/admin/actions";
import { SalonLogo } from "@/components/salon-header";
import type { Salon } from "@/lib/types";

export function PinLogin({ salon }: { salon: Salon }) {
  const router = useRouter();
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const pinId = useId();

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const res = await loginStaff({ slug: salon.slug, pin }).catch(() => null);
      if (res?.ok) router.refresh();
      else {
        setError(res && !res.ok ? res.error : "Something went wrong. Please try again.");
        setPin("");
      }
    });
  }

  return (
    <main dir="ltr" lang="en" className="mx-auto flex min-h-dvh w-full max-w-sm flex-col justify-center gap-6 px-4">
      <div className="flex items-center gap-3">
        <SalonLogo salon={salon} size={48} />
        <div>
          <p className="font-heading text-xl font-bold">{salon.name}</p>
          <p className="text-sm text-muted">Staff dashboard</p>
        </div>
      </div>
      <form onSubmit={onSubmit} className="card flex flex-col gap-4 p-5">
        <label htmlFor={pinId} className="font-semibold">
          Staff PIN
        </label>
        <input
          id={pinId}
          type="password"
          inputMode="numeric"
          autoComplete="off"
          pattern="\d{6}"
          maxLength={6}
          required
          autoFocus
          value={pin}
          onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
          aria-invalid={!!error}
          aria-describedby={error ? `${pinId}-error` : undefined}
          className="field text-center font-heading text-2xl tracking-[0.5em]"
        />
        {error && (
          <p id={`${pinId}-error`} role="alert" className="text-sm font-semibold text-danger">
            {error}
          </p>
        )}
        <button type="submit" className="btn btn-primary" disabled={pending || pin.length !== 6}>
          {pending ? "Checking…" : "Open dashboard"}
        </button>
      </form>
    </main>
  );
}
