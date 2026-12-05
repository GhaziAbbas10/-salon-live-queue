"use server";

import bcrypt from "bcryptjs";
import { z } from "zod";
import { salonThemeSchema } from "@/lib/theme/resolve";
import { ownerPasswordMatches, requireOwner } from "@/lib/server/owner";
import { clientIp, withinRateLimit } from "@/lib/server/security";
import { endOwnerSession, startOwnerSession } from "@/lib/server/session";
import { serviceClient } from "@/lib/supabase/server";

export type OwnerResult<T = undefined> = { ok: true; data?: T } | { ok: false; error: string };

const fail = (error: string) => ({ ok: false as const, error });
const UNAUTHORIZED = fail("Your session has expired. Please log in again.");

const id = z.uuid();
const slug = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9](?:[a-z0-9-]{0,38}[a-z0-9])?$/, "Slug: 1–40 lowercase letters, numbers or dashes (no dash at the ends).");
const pin = z.string().regex(/^\d{6}$/, "The PIN must be exactly 6 digits.");
const name = z.string().trim().min(1, "Enter a name.").max(80);
const chairLabel = z.string().trim().min(1, "Enter a chair label.").max(40);

function firstIssue(error: z.ZodError): string {
  return error.issues[0]?.message ?? "Please check the form.";
}

function dbError(error: { code?: string; message: string }): string {
  if (error.code === "23505") return "That slug is already taken.";
  return "Could not save. Please try again.";
}

// --- Session -----------------------------------------------------------------

export async function loginOwner(input: { password: string }): Promise<OwnerResult> {
  const ip = await clientIp();
  if (!(await withinRateLimit(`owner:${ip}`, 5, 10 * 60))) {
    return fail("Too many attempts. Please wait 10 minutes and try again.");
  }
  if (typeof input.password !== "string" || !ownerPasswordMatches(input.password)) return fail("Wrong password.");
  await startOwnerSession();
  return { ok: true };
}

export async function logoutOwner(): Promise<OwnerResult> {
  await endOwnerSession();
  return { ok: true };
}

// --- Salons ------------------------------------------------------------------

export async function createSalon(input: {
  name: string;
  slug: string;
  pin: string;
  chairs: number;
}): Promise<OwnerResult<{ id: string }>> {
  if (!(await requireOwner())) return UNAUTHORIZED;
  const parsed = z
    .object({ name, slug, pin, chairs: z.number().int().min(1, "At least 1 chair.").max(20, "At most 20 chairs.") })
    .safeParse(input);
  if (!parsed.success) return fail(firstIssue(parsed.error));

  const db = serviceClient();
  const { data: salon, error } = await db
    .from("salons")
    .insert({ name: parsed.data.name, slug: parsed.data.slug })
    .select("id")
    .single();
  if (error) return fail(dbError(error));

  const pinHash = await bcrypt.hash(parsed.data.pin, 10);
  const chairs = Array.from({ length: parsed.data.chairs }, (_, i) => ({
    salon_id: salon.id,
    label: `Chair ${i + 1}`,
    sort_order: i + 1,
  }));
  const [secret, chairInsert] = await Promise.all([
    db.from("salon_secrets").insert({ salon_id: salon.id, staff_pin_hash: pinHash }),
    db.from("chairs").insert(chairs),
  ]);
  if (secret.error || chairInsert.error) {
    await db.from("salons").delete().eq("id", salon.id);
    return fail("Could not create the salon. Please try again.");
  }
  return { ok: true, data: { id: salon.id } };
}

const timezone = z
  .string()
  .trim()
  .refine((tz) => {
    try {
      new Intl.DateTimeFormat("en", { timeZone: tz });
      return true;
    } catch {
      return false;
    }
  }, "Unknown time zone (e.g. Asia/Karachi).");

const settingsSchema = z.object({
  name,
  slug,
  address: z.string().trim().max(160).transform((s) => s || null),
  timezone,
  token_prefix: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{1,3}$/, "Token prefix: 1–3 letters."),
  avg_service_minutes: z.number().int().min(1).max(480),
  notify_when_ahead: z.number().int().min(0).max(50),
  no_show_grace_minutes: z.number().int().min(0).max(120),
  max_queue: z.number().int().min(1).max(1000).nullable(),
  default_language: z.enum(["en", "ur"]),
  wa_template_soon: z.string().trim().max(600).transform((s) => s || null),
  wa_template_turn: z.string().trim().max(600).transform((s) => s || null),
});

export type SalonSettings = z.input<typeof settingsSchema>;

export async function updateSalon(input: { id: string; settings: SalonSettings }): Promise<OwnerResult> {
  if (!(await requireOwner())) return UNAUTHORIZED;
  const salonId = id.safeParse(input.id);
  const parsed = settingsSchema.safeParse(input.settings);
  if (!salonId.success) return fail("Bad request.");
  if (!parsed.success) return fail(firstIssue(parsed.error));

  const { error } = await serviceClient().from("salons").update(parsed.data).eq("id", salonId.data);
  return error ? fail(dbError(error)) : { ok: true };
}

export async function resetPin(input: { id: string; pin: string }): Promise<OwnerResult> {
  if (!(await requireOwner())) return UNAUTHORIZED;
  const parsed = z.object({ id, pin }).safeParse(input);
  if (!parsed.success) return fail(firstIssue(parsed.error));

  const { error } = await serviceClient()
    .from("salon_secrets")
    .upsert({ salon_id: parsed.data.id, staff_pin_hash: await bcrypt.hash(parsed.data.pin, 10) });
  return error ? fail("Could not reset the PIN.") : { ok: true };
}

// --- Chairs ------------------------------------------------------------------

export async function addChair(input: { salonId: string; label: string }): Promise<OwnerResult> {
  if (!(await requireOwner())) return UNAUTHORIZED;
  const parsed = z.object({ salonId: id, label: chairLabel }).safeParse(input);
  if (!parsed.success) return fail(firstIssue(parsed.error));

  const db = serviceClient();
  const { data: last } = await db
    .from("chairs")
    .select("sort_order")
    .eq("salon_id", parsed.data.salonId)
    .order("sort_order", { ascending: false })
    .limit(1)
    .maybeSingle();
  const { error } = await db
    .from("chairs")
    .insert({ salon_id: parsed.data.salonId, label: parsed.data.label, sort_order: (last?.sort_order ?? 0) + 1 });
  return error ? fail("Could not add the chair.") : { ok: true };
}

export async function updateChair(input: { chairId: string; label: string; isActive: boolean }): Promise<OwnerResult> {
  if (!(await requireOwner())) return UNAUTHORIZED;
  const parsed = z.object({ chairId: id, label: chairLabel, isActive: z.boolean() }).safeParse(input);
  if (!parsed.success) return fail(firstIssue(parsed.error));

  const db = serviceClient();
  if (!parsed.data.isActive) {
    const { count } = await db
      .from("tickets_today")
      .select("id", { count: "exact", head: true })
      .eq("chair_id", parsed.data.chairId)
      .in("status", ["called", "in_service"]);
    if (count) return fail("This chair has a customer right now. Finish them on the staff dashboard first.");
  }
  const { error } = await db
    .from("chairs")
    .update({ label: parsed.data.label, is_active: parsed.data.isActive })
    .eq("id", parsed.data.chairId);
  return error ? fail("Could not update the chair.") : { ok: true };
}

// --- Branding ----------------------------------------------------------------

export async function saveTheme(input: { id: string; theme: unknown }): Promise<OwnerResult> {
  if (!(await requireOwner())) return UNAUTHORIZED;
  const salonId = id.safeParse(input.id);
  const theme = salonThemeSchema.safeParse(input.theme);
  if (!salonId.success) return fail("Bad request.");
  if (!theme.success) return fail("Invalid theme colours.");

  const { error } = await serviceClient().from("salons").update({ theme: theme.data }).eq("id", salonId.data);
  return error ? fail("Could not save the theme.") : { ok: true };
}

const LOGO_TYPES: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" };
const LOGO_MAX_BYTES = 1024 * 1024;

export async function uploadLogo(formData: FormData): Promise<OwnerResult> {
  if (!(await requireOwner())) return UNAUTHORIZED;
  const salonId = id.safeParse(formData.get("salonId"));
  const file = formData.get("logo");
  if (!salonId.success || !(file instanceof File)) return fail("Choose an image file.");
  const ext = LOGO_TYPES[file.type];
  if (!ext) return fail("Use a PNG, JPG or WebP image.");
  if (file.size > LOGO_MAX_BYTES) return fail("The logo must be 1 MB or smaller.");

  const db = serviceClient();
  const path = `${salonId.data}/${Date.now()}.${ext}`;
  const upload = await db.storage.from("logos").upload(path, file, { contentType: file.type, upsert: false });
  if (upload.error) return fail("Upload failed. Check that the public 'logos' bucket exists.");

  const { data: previous } = await db.from("salons").select("logo_url").eq("id", salonId.data).single();
  const logoUrl = db.storage.from("logos").getPublicUrl(path).data.publicUrl;
  const { error } = await db.from("salons").update({ logo_url: logoUrl }).eq("id", salonId.data);
  if (error) return fail("Could not save the logo.");
  await removeStoredLogo(previous?.logo_url ?? null);
  return { ok: true };
}

export async function removeLogo(input: { id: string }): Promise<OwnerResult> {
  if (!(await requireOwner())) return UNAUTHORIZED;
  const salonId = id.safeParse(input.id);
  if (!salonId.success) return fail("Bad request.");

  const db = serviceClient();
  const { data: previous } = await db.from("salons").select("logo_url").eq("id", salonId.data).single();
  const { error } = await db.from("salons").update({ logo_url: null }).eq("id", salonId.data);
  if (error) return fail("Could not remove the logo.");
  await removeStoredLogo(previous?.logo_url ?? null);
  return { ok: true };
}

/** Delete an old logo file if it lives in our bucket. */
async function removeStoredLogo(url: string | null): Promise<void> {
  const marker = "/storage/v1/object/public/logos/";
  const index = url?.indexOf(marker) ?? -1;
  if (!url || index < 0) return;
  await serviceClient()
    .storage.from("logos")
    .remove([decodeURIComponent(url.slice(index + marker.length))]);
}
