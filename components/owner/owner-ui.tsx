"use client";

import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import type { OwnerResult } from "@/app/owner/actions";

// Small shared pieces for the owner console forms.

/** Run an owner action, then refresh server data; reports success/error text. */
export function useOwnerAction() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const run = (action: () => Promise<OwnerResult<unknown>>, success: string, after?: () => void) => {
    setMessage(null);
    startTransition(async () => {
      const res = await action().catch(() => ({ ok: false as const, error: "Network error. Please try again." }));
      if (res.ok) {
        setMessage({ ok: true, text: success });
        after?.();
        router.refresh();
      } else {
        setMessage({ ok: false, text: res.error });
      }
    });
  };
  return { pending, message, run };
}

export function Status({ message }: { message: { ok: boolean; text: string } | null }) {
  if (!message) return null;
  return (
    <p role={message.ok ? "status" : "alert"} className={`text-sm font-semibold ${message.ok ? "text-success" : "text-danger"}`}>
      {message.text}
    </p>
  );
}

export function Section({ title, children }: { title: string; children: React.ReactNode }) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className="card flex flex-col gap-4 p-5">
      <h2 id={headingId} className="font-heading text-lg font-bold">
        {title}
      </h2>
      {children}
    </section>
  );
}

export function Field({
  id,
  label,
  hint,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold">
        {label}
      </label>
      {children}
      {hint && <span className="text-xs text-muted">{hint}</span>}
    </div>
  );
}
