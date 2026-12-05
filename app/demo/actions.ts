"use server";

import { z } from "zod";
import { DEMO_NAMES, DEMO_PHONE_NAME, DEMO_SLUG } from "@/lib/demo";
import { clientIp, newAccessKey, withinRateLimit } from "@/lib/server/security";
import { serviceClient } from "@/lib/supabase/server";
import type { TicketStatus } from "@/lib/types";

// Demo controls for the /demo pitch screen. Every action re-checks on the
// server that the salon is a demo salon, so real salons can never be touched.

type DemoResult<T = object> = ({ ok: true } & T) | { ok: false; error: string };

const MINUTE = 60_000;
const ago = (minutes: number) => new Date(Date.now() - minutes * MINUTE).toISOString();
const between = (min: number, max: number) => min + Math.random() * (max - min);
const pick = <T,>(items: T[]) => items[Math.floor(Math.random() * items.length)];

async function demoSalon(): Promise<{ id: string; token_prefix: string } | null> {
  const ip = await clientIp();
  if (!(await withinRateLimit(`demo:${ip}`, 200, 10 * 60))) return null;
  const { data } = await serviceClient()
    .from("salons")
    .select("id, token_prefix, is_demo")
    .eq("slug", DEMO_SLUG)
    .maybeSingle();
  return data?.is_demo ? data : null;
}

async function clearToday(salonId: string): Promise<void> {
  const db = serviceClient();
  const { data: salon } = await db.from("salons").select("timezone").eq("id", salonId).single();
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: salon?.timezone ?? "Asia/Karachi" }).format(new Date());
  await db.from("tickets").delete().eq("salon_id", salonId).eq("service_date", today);
  await db.from("daily_counters").delete().eq("salon_id", salonId).eq("service_date", today);
}

async function addCustomer(salonId: string, name: string, source: "walk_in" | "online", keyHash?: string) {
  const { data, error } = await serviceClient().rpc("join_queue", {
    p_salon_id: salonId,
    p_name: name,
    p_phone: null,
    p_source: source,
    p_access_key_hash: keyHash ?? newAccessKey().hash,
    p_enforce_limits: false,
  });
  if (error) throw error;
  return (data as { ticket_id: string; token_label: string }[])[0];
}

/** Rush hour: every chair busy, a line of walk-ins, and the phone's ticket 4th in line. */
export async function simulateRushHour(): Promise<DemoResult<{ ticketId: string; key: string }>> {
  const salon = await demoSalon();
  if (!salon) return { ok: false, error: "Demo mode is only available for the demo salon." };

  const db = serviceClient();
  await clearToday(salon.id);
  await db.from("salons").update({ is_queue_open: true }).eq("id", salon.id);

  const { data: chairs } = await db.from("chairs").select("id").eq("salon_id", salon.id).eq("is_active", true).order("sort_order");
  const names = [...DEMO_NAMES].sort(() => Math.random() - 0.5);

  // Fill every chair with a service that started a while ago.
  for (const chair of chairs ?? []) {
    await addCustomer(salon.id, names.pop()!, "walk_in");
    const { data: ticketId } = await db.rpc("advance_chair", { p_chair_id: chair.id, p_expected_ticket_id: null });
    const startedMinutesAgo = between(4, 24);
    await db
      .from("tickets")
      .update({
        status: "in_service",
        joined_at: ago(startedMinutesAgo + between(15, 40)),
        called_at: ago(startedMinutesAgo + 1),
        started_at: ago(startedMinutesAgo),
      })
      .eq("id", ticketId);
  }

  // Three walk-ins ahead, then the phone's online ticket, then a couple behind.
  for (let i = 0; i < 3; i++) {
    const t = await addCustomer(salon.id, names.pop()!, "walk_in");
    await db.from("tickets").update({ joined_at: ago(14 - i * 4) }).eq("id", t.ticket_id);
  }
  const { key, hash } = newAccessKey();
  const phone = await addCustomer(salon.id, DEMO_PHONE_NAME, "online", hash);
  for (let i = 0; i < 2; i++) await addCustomer(salon.id, names.pop()!, "walk_in");

  return { ok: true, ticketId: phone.ticket_id, key };
}

type TickTicket = { id: string; token_label: string; status: TicketStatus; chair_id: string | null };

/**
 * One Auto-play step: finish a random busy chair (which calls the next
 * customer), or press "Started" on a called one, and now and then add a new
 * walk-in. The phone's ticket is never finished, so it stays on "Your turn".
 */
export async function autoPlayStep(input: { phoneTicketId: string | null }): Promise<
  DemoResult<{ message: string; phoneStatus: TicketStatus | null }>
> {
  const phoneTicketId = z.uuid().nullable().safeParse(input.phoneTicketId).data ?? null;
  const salon = await demoSalon();
  if (!salon) return { ok: false, error: "Demo mode is only available for the demo salon." };

  const db = serviceClient();
  const [{ data: chairs }, { data: rows }] = await Promise.all([
    db.from("chairs").select("id, label").eq("salon_id", salon.id).eq("is_active", true),
    db.from("tickets_today").select("id, token_label, status, chair_id").eq("salon_id", salon.id).order("token_number"),
  ]);
  const tickets = (rows ?? []) as TickTicket[];
  const label = (chairId: string | null) => chairs?.find((c) => c.id === chairId)?.label ?? "Chair";
  const messages: string[] = [];

  const waiting = tickets.filter((t) => t.status === "waiting");
  if (Math.random() < 0.3 && waiting.length < 10) {
    const t = await addCustomer(salon.id, pick(DEMO_NAMES), "walk_in");
    messages.push(`${t.token_label} walked in`);
  }

  const atChair = tickets.filter((t) => (t.status === "called" || t.status === "in_service") && t.chair_id);
  const busy = atChair.filter((t) => t.id !== phoneTicketId);
  const freeChair = chairs?.find((c) => !atChair.some((t) => t.chair_id === c.id));

  if (freeChair && waiting.length > 0) {
    const { data: calledId } = await db.rpc("advance_chair", { p_chair_id: freeChair.id, p_expected_ticket_id: null });
    const called = tickets.find((t) => t.id === calledId);
    if (called) messages.push(`${freeChair.label}: ${called.token_label} called`);
  } else if (busy.length > 0) {
    const t = pick(busy);
    // Demo timings: pretend each service took a realistic 12–25 minutes, so
    // wait estimates keep looking like a real salon.
    const startedAt = ago(between(12, 25));
    if (t.status === "called" && Math.random() < 0.5) {
      await db.from("tickets").update({ status: "in_service", started_at: startedAt }).eq("id", t.id).eq("status", "called");
      messages.push(`${label(t.chair_id)}: ${t.token_label} started`);
    } else {
      if (t.status === "called") {
        await db.from("tickets").update({ status: "in_service", started_at: startedAt }).eq("id", t.id).eq("status", "called");
      }
      const { data: nextId } = await db.rpc("advance_chair", {
        p_chair_id: t.chair_id,
        p_expected_ticket_id: t.id,
        p_outcome: "done",
      });
      const next = tickets.find((x) => x.id === nextId);
      messages.push(`${label(t.chair_id)}: ${t.token_label} done${next ? `, ${next.token_label} called` : ""}`);
    }
  }

  let phoneStatus: TicketStatus | null = null;
  if (phoneTicketId) {
    const { data } = await db.from("tickets").select("status").eq("id", phoneTicketId).maybeSingle();
    phoneStatus = (data?.status as TicketStatus | undefined) ?? null;
  }
  return { ok: true, message: messages.join(" · ") || "Waiting…", phoneStatus };
}

/** Delete today's demo tickets and restart token numbers. */
export async function resetDemo(): Promise<DemoResult> {
  const salon = await demoSalon();
  if (!salon) return { ok: false, error: "Demo mode is only available for the demo salon." };
  await clearToday(salon.id);
  return { ok: true };
}
