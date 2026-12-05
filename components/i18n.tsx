"use client";

import { createContext, useCallback, useContext, type ReactNode } from "react";
import en, { type MessageKey } from "@/messages/en";
import type { Language } from "@/lib/types";

type Vars = Record<string, string | number>;
type T = (key: MessageKey, vars?: Vars) => string;

const I18nContext = createContext<{ lang: Language; t: T }>({
  lang: "en",
  t: (key, vars) => interpolate(en[key], vars),
});

function interpolate(text: string, vars?: Vars): string {
  if (!vars) return text;
  return text.replace(/\{(\w+)\}/g, (match, name: string) => (name in vars ? String(vars[name]) : match));
}

export function I18nProvider({ lang, children }: { lang: Language; children: ReactNode }) {
  // Only English ships until the Urdu dictionary lands.
  const t = useCallback<T>((key, vars) => interpolate(en[key], vars), []);
  return <I18nContext.Provider value={{ lang, t }}>{children}</I18nContext.Provider>;
}

export function useT() {
  return useContext(I18nContext);
}
