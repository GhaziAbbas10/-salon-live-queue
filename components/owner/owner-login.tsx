"use client";

import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { loginOwner } from "@/app/owner/actions";

export function OwnerLogin() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const inputId = useId();

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-sm flex-col justify-center gap-6 px-4">
      <div>
        <h1 className="font-heading text-2xl font-bold">Owner console</h1>
        <p className="text-sm text-muted">Manage salons, branding and staff PINs.</p>
      </div>
      <form
        className="card flex flex-col gap-4 p-5"
        onSubmit={(e) => {
          e.preventDefault();
          setError(null);
          startTransition(async () => {
            const res = await loginOwner({ password }).catch(() => null);
            if (res?.ok) router.refresh();
            else setError(res && !res.ok ? res.error : "Something went wrong. Please try again.");
          });
        }}
      >
        <label htmlFor={inputId} className="font-semibold">
          Password
        </label>
        <input
          id={inputId}
          type="password"
          autoComplete="current-password"
          required
          autoFocus
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          aria-invalid={!!error}
          className="field"
        />
        {error && (
          <p role="alert" className="text-sm font-semibold text-danger">
            {error}
          </p>
        )}
        <button type="submit" className="btn btn-primary" disabled={pending || !password}>
          {pending ? "Checking…" : "Log in"}
        </button>
      </form>
    </main>
  );
}
