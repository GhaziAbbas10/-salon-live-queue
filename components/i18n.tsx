"use client";

import { createContext, useCallback, useContext, useSyncExternalStore, type ReactNode } from "react";
import en, { type MessageKey, type Messages } from "@/messages/en";
import ur from "@/messages/ur";
import type { Language } from "@/lib/types";

type Vars = Record<string, string | number>;
type T = (key: MessageKey, vars?: Vars) => string;

const DICTIONARIES: Record<Language, Messages> = { en, ur };

function interpolate(text: string, vars?: Vars): string {
  if (!vars) return text;
  return text.replace(/\{(\w+)\}/g, (match, name: string) => (name in vars ? String(vars[name]) : match));
}

// The viewer's own language choice (from the اردو / English toggle) is kept
// in localStorage and wins over the salon's default language.
const STORAGE_KEY = "slq:lang";
const CHANGE_EVENT = "slq:lang-change";

function readChoice(): Language | null {
  try {
    const value = window.localStorage.getItem(STORAGE_KEY);
    return value === "en" || value === "ur" ? value : null;
  } catch {
    return null;
  }
}

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

function setChoice(lang: Language) {
  try {
    window.localStorage.setItem(STORAGE_KEY, lang);
  } catch {
    // Not saved, but this page still switches below.
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

type I18n = { lang: Language; t: T; setLang: (lang: Language) => void };

const I18nContext = createContext<I18n>({
  lang: "en",
  t: (key, vars) => interpolate(en[key], vars),
  setLang: () => {},
});

/**
 * Provides t() and the current language, and sets lang/dir on a wrapper so
 * Urdu pages render right-to-left in Nastaliq.
 */
export function I18nProvider({ lang: defaultLang, children }: { lang: Language; children: ReactNode }) {
  const choice = useSyncExternalStore(subscribe, readChoice, () => null);
  const lang = choice ?? defaultLang;
  const t = useCallback<T>((key, vars) => interpolate(DICTIONARIES[lang][key] ?? en[key], vars), [lang]);

  return (
    <I18nContext.Provider value={{ lang, t, setLang: setChoice }}>
      <div lang={lang} dir={lang === "ur" ? "rtl" : "ltr"}>
        {children}
      </div>
    </I18nContext.Provider>
  );
}

export function useT() {
  return useContext(I18nContext);
}

/** The "اردو" / "English" switch. */
export function LanguageToggle({ className = "" }: { className?: string }) {
  const { lang, setLang } = useT();
  const next: Language = lang === "ur" ? "en" : "ur";
  return (
    <button
      type="button"
      onClick={() => setLang(next)}
      lang={next}
      aria-label={next === "ur" ? "اردو میں دیکھیں (Switch to Urdu)" : "Switch to English"}
      className={`btn btn-ghost btn-sm ${next === "ur" ? "font-urdu" : "font-sans"} ${className}`}
    >
      {next === "ur" ? "اردو" : "English"}
    </button>
  );
}
