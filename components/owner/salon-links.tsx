"use client";

import { useState } from "react";

export function salonLinks(appUrl: string, slug: string) {
  return [
    { label: "Join", url: `${appUrl}/s/${slug}` },
    { label: "Admin", url: `${appUrl}/s/${slug}/admin` },
    { label: "Display", url: `${appUrl}/s/${slug}/display` },
    { label: "Poster", url: `${appUrl}/s/${slug}/poster` },
  ];
}

export function SalonLinks({ appUrl, slug }: { appUrl: string; slug: string }) {
  return (
    <ul className="flex flex-col gap-2">
      {salonLinks(appUrl, slug).map((link) => (
        <li key={link.label} className="flex items-center gap-2">
          <span className="w-16 shrink-0 text-sm font-semibold text-muted">{link.label}</span>
          <a
            href={link.url}
            target="_blank"
            rel="noopener noreferrer"
            dir="ltr"
            className="min-w-0 flex-1 truncate text-sm underline decoration-line underline-offset-4 hover:decoration-primary"
          >
            {link.url}
          </a>
          <CopyButton text={link.url} label={`Copy ${link.label.toLowerCase()} link`} />
        </li>
      ))}
    </ul>
  );
}

export function CopyButton({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      aria-label={label}
      className="btn btn-ghost btn-sm min-w-20"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        } catch {
          // Clipboard blocked (e.g. insecure context): the link is still selectable.
        }
      }}
    >
      <span aria-live="polite">{copied ? "Copied" : "Copy"}</span>
    </button>
  );
}
