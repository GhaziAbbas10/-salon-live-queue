import "server-only";
import { publicEnv } from "@/lib/env";
import { serverEnv } from "@/lib/env.server";
import { serviceClient } from "@/lib/supabase/server";
import type { Language, Salon } from "@/lib/types";
import { fillTemplate, templateFor, ticketLink, type AlertKind, type TemplateVars } from "./templates";

/** A WhatsApp message about one ticket. */
export type AlertMessage = {
  kind: AlertKind;
  toE164: string;
  language: Language;
  vars: TemplateVars;
  /** The salon's template filled in (used by providers that send free text). */
  text: string;
};

export interface NotifyProvider {
  readonly name: "manual" | "meta_cloud_api";
  /** True if this provider sends messages by itself (manual relies on staff taps). */
  readonly automatic: boolean;
  send(message: AlertMessage): Promise<void>;
}

/** v1: staff send each message with a one-tap wa.me link; nothing is sent automatically. */
const manualProvider: NotifyProvider = {
  name: "manual",
  automatic: false,
  async send() {},
};

/**
 * v2: WhatsApp Cloud API. Needs a WhatsApp Business account with two
 * approved templates:
 *   queue_soon: body params {{1}} name, {{2}} token, {{3}} salon, {{4}} link
 *   queue_turn: body params {{1}} token, {{2}} chair
 * in English (en) and/or Urdu (ur).
 */
function metaCloudProvider(token: string, phoneNumberId: string): NotifyProvider {
  return {
    name: "meta_cloud_api",
    automatic: true,
    async send(message) {
      const { vars } = message;
      const params =
        message.kind === "soon" ? [vars.name, vars.token, vars.salon, vars.link] : [vars.token, vars.chair || "-"];
      const res = await fetch(`https://graph.facebook.com/v21.0/${phoneNumberId}/messages`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          to: message.toE164.replace(/\D/g, ""),
          type: "template",
          template: {
            name: message.kind === "soon" ? "queue_soon" : "queue_turn",
            language: { code: message.language },
            components: [{ type: "body", parameters: params.map((text) => ({ type: "text", text })) }],
          },
        }),
      });
      if (!res.ok) throw new Error(`WhatsApp Cloud API ${res.status}: ${await res.text()}`);
    },
  };
}

export function notifyProvider(): NotifyProvider {
  if (serverEnv.whatsappProvider === "meta_cloud_api" && serverEnv.metaWaToken && serverEnv.metaWaPhoneNumberId) {
    return metaCloudProvider(serverEnv.metaWaToken, serverEnv.metaWaPhoneNumberId);
  }
  return manualProvider;
}

type AlertRow = {
  id: string;
  token_label: string;
  token_number: number;
  status: string;
  chair_id: string | null;
  soon_alert_at: string | null;
  turn_alert_at: string | null;
  ticket_contacts: { customer_name: string; phone_e164: string | null } | null;
};

/**
 * With an automatic provider, send "soon" to waiting customers within
 * notify_when_ahead and "turn" to called customers, once each. Each alert
 * is claimed first (timestamp set only if still empty), so concurrent
 * calls never send the same message twice. A no-op for the manual provider.
 */
export async function autoNotify(salonId: string): Promise<void> {
  const provider = notifyProvider();
  if (!provider.automatic) return;

  const db = serviceClient();
  const { data: salon } = await db
    .from("salons")
    .select("slug, name, notify_when_ahead, default_language, wa_template_soon, wa_template_turn")
    .eq("id", salonId)
    .single();
  if (!salon) return;
  const { data: chairs } = await db.from("chairs").select("id, label").eq("salon_id", salonId);
  const { data } = await db
    .from("tickets_today")
    .select("id, token_label, token_number, status, chair_id, soon_alert_at, turn_alert_at, ticket_contacts(customer_name, phone_e164)")
    .eq("salon_id", salonId)
    .in("status", ["waiting", "called"])
    .order("token_number");
  const rows = (data ?? []) as unknown as AlertRow[];

  const due: { row: AlertRow; kind: AlertKind }[] = [];
  let ahead = 0;
  for (const row of rows) {
    if (row.status === "called" && !row.turn_alert_at) due.push({ row, kind: "turn" });
    if (row.status === "waiting") {
      if (ahead <= salon.notify_when_ahead && !row.soon_alert_at) due.push({ row, kind: "soon" });
      ahead++;
    }
  }

  for (const { row, kind } of due) {
    const phone = row.ticket_contacts?.phone_e164;
    if (!phone) continue;
    const column = kind === "soon" ? "soon_alert_at" : "turn_alert_at";
    const { data: claimed } = await db
      .from("tickets")
      .update({ [column]: new Date().toISOString() })
      .eq("id", row.id)
      .is(column, null)
      .select("id");
    if (!claimed?.length) continue;

    const vars: TemplateVars = {
      name: row.ticket_contacts?.customer_name ?? "",
      token: row.token_label,
      salon: salon.name,
      chair: chairs?.find((c) => c.id === row.chair_id)?.label ?? "",
      link: ticketLink(publicEnv.appUrl, salon.slug, row.id),
    };
    const message: AlertMessage = {
      kind,
      toE164: phone,
      language: salon.default_language,
      vars,
      text: fillTemplate(templateFor(salon as Pick<Salon, "wa_template_soon" | "wa_template_turn" | "default_language">, kind), vars),
    };
    try {
      await provider.send(message);
    } catch (err) {
      // Release the claim so staff can still send it by hand.
      await db.from("tickets").update({ [column]: null }).eq("id", row.id);
      console.error("[notify]", err);
    }
  }
}
