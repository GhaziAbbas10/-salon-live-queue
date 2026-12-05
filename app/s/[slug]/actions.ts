"use server";

import { after } from "next/server";
import { z } from "zod";
import { autoNotify } from "@/lib/notify";
import { normalizePkPhone } from "@/lib/queue/phone";
import { accessKeyMatches, clientIp, newAccessKey, withinRateLimit } from "@/lib/server/security";
import { serviceClient } from "@/lib/supabase/server";

const JOIN_LIMIT = 10;
const JOIN_WINDOW_SECONDS = 10 * 60;

const slugSchema = z.string().regex(/^[a-z0-9-]{1,40}$/);

const joinSchema = z.object({
  slug: slugSchema,
  name: z
    .string()
    .transform((s) => s.replace(/[\u0000-\u001f\u007f]/g, "").replace(/\s+/g, " ").trim())
    .pipe(z.string().min(1).max(40)),
  phone: z.string().max(30),
});

export type JoinError = "name" | "phone" | "closed" | "full" | "rate" | "generic";
export type JoinResult =
  | { ok: true; ticketId: string; key: string | null; existing: boolean }
  | { ok: false; error: JoinError };

export async function joinQueue(input: { slug: string; name: string; phone: string }): Promise<JoinResult> {
  const parsed = joinSchema.safeParse(input);
  if (!parsed.success) {
    const field = parsed.error.issues[0]?.path[0];
    return { ok: false, error: field === "phone" ? "phone" : field === "name" ? "name" : "generic" };
  }
  const phone = normalizePkPhone(parsed.data.phone);
  if (!phone) return { ok: false, error: "phone" };

  const db = serviceClient();
  const { data: salon } = await db.from("salons").select("id").eq("slug", parsed.data.slug).maybeSingle();
  if (!salon) return { ok: false, error: "generic" };

  const ip = await clientIp();
  if (!(await withinRateLimit(`join:${salon.id}:${ip}`, JOIN_LIMIT, JOIN_WINDOW_SECONDS))) {
    return { ok: false, error: "rate" };
  }

  const { key, hash } = newAccessKey();
  const { data, error } = await db.rpc("join_queue", {
    p_salon_id: salon.id,
    p_name: parsed.data.name,
    p_phone: phone,
    p_source: "online",
    p_access_key_hash: hash,
  });
  if (error) {
    if (error.message.includes("QUEUE_CLOSED")) return { ok: false, error: "closed" };
    if (error.message.includes("QUEUE_FULL")) return { ok: false, error: "full" };
    return { ok: false, error: "generic" };
  }

  const row = (data as { ticket_id: string; is_existing: boolean }[])[0];
  if (!row.is_existing) after(() => autoNotify(salon.id));
  // An existing ticket keeps its original key; this browser can view it but not cancel it.
  return { ok: true, ticketId: row.ticket_id, key: row.is_existing ? null : key, existing: row.is_existing };
}

const leaveSchema = z.object({
  slug: slugSchema,
  ticketId: z.uuid(),
  key: z.string().min(16).max(100),
});

export type LeaveResult = { ok: true } | { ok: false; error: "forbidden" | "not_waiting" | "generic" };

export async function leaveQueue(input: { slug: string; ticketId: string; key: string }): Promise<LeaveResult> {
  const parsed = leaveSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "forbidden" };
  const { slug, ticketId, key } = parsed.data;

  const db = serviceClient();
  const { data: ticket } = await db
    .from("tickets")
    .select("id, status, salons!inner(slug), ticket_contacts!inner(access_key_hash)")
    .eq("id", ticketId)
    .eq("salons.slug", slug)
    .maybeSingle();
  const contact = ticket?.ticket_contacts as unknown as { access_key_hash: string } | null;
  if (!ticket || !contact || !accessKeyMatches(key, contact.access_key_hash)) {
    return { ok: false, error: "forbidden" };
  }

  const { data: updated, error } = await db
    .from("tickets")
    .update({ status: "cancelled", finished_at: new Date().toISOString() })
    .eq("id", ticketId)
    .eq("status", "waiting")
    .select("salon_id");
  if (error) return { ok: false, error: "generic" };
  if (!updated?.length) return { ok: false, error: "not_waiting" };
  const salonId = updated[0].salon_id as string;
  after(() => autoNotify(salonId));
  return { ok: true };
}
