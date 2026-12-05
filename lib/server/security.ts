import "server-only";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { headers } from "next/headers";
import { serviceClient } from "@/lib/supabase/server";

/** A random ticket access key (192 bits) and the SHA-256 hash we store. */
export function newAccessKey(): { key: string; hash: string } {
  const key = randomBytes(24).toString("base64url");
  return { key, hash: hashAccessKey(key) };
}

export function hashAccessKey(key: string): string {
  return createHash("sha256").update(key).digest("hex");
}

export function accessKeyMatches(key: string, storedHash: string): boolean {
  const a = Buffer.from(hashAccessKey(key), "hex");
  const b = Buffer.from(storedHash, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Best-effort client IP (Vercel sets x-forwarded-for). */
export async function clientIp(): Promise<string> {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown";
}

/**
 * Count one attempt in `bucket`. Returns false once more than `limit`
 * attempts were made inside the window. Fails open if the database call
 * errors, so a rate-limit hiccup never blocks real customers.
 */
export async function withinRateLimit(bucket: string, limit: number, windowSeconds: number): Promise<boolean> {
  const { data, error } = await serviceClient().rpc("hit_rate_limit", {
    p_bucket: bucket,
    p_limit: limit,
    p_window_seconds: windowSeconds,
  });
  if (error) return true;
  return data === true;
}
