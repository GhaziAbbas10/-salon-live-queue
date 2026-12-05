import type { Language, Salon } from "@/lib/types";

export type AlertKind = "soon" | "turn";

export const DEFAULT_TEMPLATES: Record<Language, Record<AlertKind, string>> = {
  en: {
    soon: "{name}, your token {token} at {salon} is coming up — please start heading over. Live status: {link}",
    turn: "{token} — it's your turn! Please come to the salon. Chair: {chair}",
  },
  ur: {
    soon: "{name}، {salon} پر آپ کا ٹوکن {token} قریب ہے — براہِ کرم سیلون کی طرف روانہ ہو جائیں۔ لائیو اسٹیٹس: {link}",
    turn: "{token} — آپ کی باری ہے! براہِ کرم سیلون تشریف لائیں۔ کرسی: {chair}",
  },
};

export type TemplateVars = { name: string; token: string; salon: string; chair: string; link: string };

/** The salon's own template, or the default in the salon's language. */
export function templateFor(salon: Pick<Salon, "wa_template_soon" | "wa_template_turn" | "default_language">, kind: AlertKind): string {
  const custom = kind === "soon" ? salon.wa_template_soon : salon.wa_template_turn;
  return custom?.trim() || DEFAULT_TEMPLATES[salon.default_language][kind];
}

/** Fill {name}, {token}, {salon}, {chair} and {link}; unknown placeholders are left as they are. */
export function fillTemplate(template: string, vars: TemplateVars): string {
  return template.replace(/\{(name|token|salon|chair|link)\}/g, (_, key: keyof TemplateVars) => vars[key]);
}

/** Public live-ticket link (no access key: viewing needs none). */
export function ticketLink(appUrl: string, slug: string, ticketId: string): string {
  return `${appUrl}/s/${slug}/t/${ticketId}`;
}

/** One-tap WhatsApp link: https://wa.me/<digits>?text=<message>. */
export function waMeLink(phoneE164: string, text: string): string {
  return `https://wa.me/${phoneE164.replace(/\D/g, "")}?text=${encodeURIComponent(text)}`;
}
