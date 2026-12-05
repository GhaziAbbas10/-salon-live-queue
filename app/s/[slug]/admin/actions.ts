"use server";

import bcrypt from "bcryptjs";
import { after } from "next/server";
import { z } from "zod";
import { getSalonBySlug } from "@/lib/data/public";
import { autoNotify } from "@/lib/notify";
import { normalizePkPhone } from "@/lib/queue/phone";
import { clientIp, newAccessKey, withinRateLimit } from "@/lib/server/security";
import { endStaffSession, startStaffSession } from "@/lib/server/session";
import { requireStaff } from "@/lib/server/staff";
import { serviceClient } from "@/lib/supabase/server";

export type ActionResult = { ok: true } | { ok: false; error: string };

const PIN_LIMIT = 5;
const PIN_WINDOW_SECONDS = 10 * 60;

const slug = z.string().regex(/^[a-z0-9-]{1,40}$/);
const id = z.uuid();

const fail = (error: string): ActionResult => ({ ok: false, error });

// --- Session -----------------------------------------------------------------

export async function loginStaff(input: { slug: string; pin: string }): Promise<ActionResult> {
  const parsed = z.object({ slug, pin: z.string().regex(/^\d{6}$/) }).safeParse(input);
  if (!parsed.success) return fail("Enter the 6-digit PIN.");

  const salon = await getSalonBySlug(parsed.data.slug);
  if (!salon) return fail("Salon not found.");

  const ip = await clientIp();
  if (!(await withinRateLimit(`pin:${salon.id}:${ip}`, PIN_LIMIT, PIN_WINDOW_SECONDS))) {
    return fail("Too many attempts. Please wait 10 minutes and try again.");
  }

  const { data: secret } = await serviceClient()
    .from("salon_secrets")
    .select("staff_pin_hash")
    .eq("salon_id", salon.id)
    .maybeSingle();
  if (!secret || !(await bcrypt.compare(parsed.data.pin, secret.staff_pin_hash))) {
    return fail("Wrong PIN.");
  }

  await startStaffSession(salon.slug, salon.id);
  return { ok: true };
}

export async function logoutStaff(input: { slug: string }): Promise<ActionResult> {
  const parsed = slug.safeParse(input.slug);
  if (!parsed.success) return fail("Bad request.");
  await endStaffSession(parsed.data);
  return { ok: true };
}

// --- Queue actions (all require a staff session for the salon) ----------------

/** Done / No-show (finish current ticket and call the next) or Call next on an empty chair. */
export async function advanceChair(input: {
  slug: string;
  chairId: string;
  expectedTicketId: string | null;
  outcome: "done" | "no_show";
}): Promise<ActionResult> {
  const parsed = z
    .object({ slug, chairId: id, expectedTicketId: id.nullable(), outcome: z.enum(["done", "no_show"]) })
    .safeParse(input);
  if (!parsed.success) return fail("Bad request.");
  const salon = await requireStaff(parsed.data.slug);
  if (!salon) return fail("unauthorized");

  const db = serviceClient();
  const { data: chair } = await db.from("chairs").select("salon_id").eq("id", parsed.data.chairId).maybeSingle();
  if (chair?.salon_id !== salon.id) return fail("Chair not found.");

  const { error } = await db.rpc("advance_chair", {
    p_chair_id: parsed.data.chairId,
    p_expected_ticket_id: parsed.data.expectedTicketId,
    p_outcome: parsed.data.outcome,
  });
  if (error) return fail(error.message.includes("NOT_CALLED") ? "Only a called customer can be a no-show." : "Could not update the chair.");
  after(() => autoNotify(salon.id));
  return { ok: true };
}

/** Called → In chair. */
export async function startService(input: { slug: string; ticketId: string }): Promise<ActionResult> {
  const parsed = z.object({ slug, ticketId: id }).safeParse(input);
  if (!parsed.success) return fail("Bad request.");
  const salon = await requireStaff(parsed.data.slug);
  if (!salon) return fail("unauthorized");

  const { error } = await serviceClient()
    .from("tickets")
    .update({ status: "in_service", started_at: new Date().toISOString() })
    .eq("id", parsed.data.ticketId)
    .eq("salon_id", salon.id)
    .eq("status", "called");
  return error ? fail("Could not start the service.") : { ok: true };
}

/** Remove a waiting ticket (staff-side cancel). */
export async function removeTicket(input: { slug: string; ticketId: string }): Promise<ActionResult> {
  const parsed = z.object({ slug, ticketId: id }).safeParse(input);
  if (!parsed.success) return fail("Bad request.");
  const salon = await requireStaff(parsed.data.slug);
  if (!salon) return fail("unauthorized");

  const { error } = await serviceClient()
    .from("tickets")
    .update({ status: "cancelled", finished_at: new Date().toISOString() })
    .eq("id", parsed.data.ticketId)
    .eq("salon_id", salon.id)
    .eq("status", "waiting");
  if (error) return fail("Could not remove the ticket.");
  after(() => autoNotify(salon.id));
  return { ok: true };
}

/** Add a walk-in customer. Staff can add walk-ins even when the online queue is closed or full. */
export async function addWalkIn(input: { slug: string; name: string; phone: string }): Promise<ActionResult> {
  const parsed = z
    .object({
      slug,
      name: z
        .string()
        .transform((s) => s.replace(/[\u0000-\u001f\u007f]/g, "").replace(/\s+/g, " ").trim())
        .pipe(z.string().min(1, "Enter a name.").max(40)),
      phone: z.string().max(30),
    })
    .safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Bad request.");
  const salon = await requireStaff(parsed.data.slug);
  if (!salon) return fail("unauthorized");

  let phone: string | null = null;
  if (parsed.data.phone.trim()) {
    phone = normalizePkPhone(parsed.data.phone);
    if (!phone) return fail("That doesn't look like a Pakistani mobile number.");
  }

  const { error } = await serviceClient().rpc("join_queue", {
    p_salon_id: salon.id,
    p_name: parsed.data.name,
    p_phone: phone,
    p_source: "walk_in",
    p_access_key_hash: newAccessKey().hash,
    p_enforce_limits: false,
  });
  if (error) return fail("Could not add the walk-in.");
  after(() => autoNotify(salon.id));
  return { ok: true };
}

export async function setQueueOpen(input: { slug: string; open: boolean }): Promise<ActionResult> {
  const parsed = z.object({ slug, open: z.boolean() }).safeParse(input);
  if (!parsed.success) return fail("Bad request.");
  const salon = await requireStaff(parsed.data.slug);
  if (!salon) return fail("unauthorized");

  const { error } = await serviceClient().from("salons").update({ is_queue_open: parsed.data.open }).eq("id", salon.id);
  return error ? fail("Could not update the queue.") : { ok: true };
}

/** Record that staff tapped the WhatsApp button. */
export async function markAlerted(input: { slug: string; ticketId: string; kind: "soon" | "turn" }): Promise<ActionResult> {
  const parsed = z.object({ slug, ticketId: id, kind: z.enum(["soon", "turn"]) }).safeParse(input);
  if (!parsed.success) return fail("Bad request.");
  const salon = await requireStaff(parsed.data.slug);
  if (!salon) return fail("unauthorized");

  const column = parsed.data.kind === "soon" ? "soon_alert_at" : "turn_alert_at";
  const { error } = await serviceClient()
    .from("tickets")
    .update({ [column]: new Date().toISOString() })
    .eq("id", parsed.data.ticketId)
    .eq("salon_id", salon.id);
  return error ? fail("Could not record the message.") : { ok: true };
}
