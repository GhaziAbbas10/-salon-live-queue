import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";
import { serverEnv } from "@/lib/env.server";
import { hasOwnerSession } from "@/lib/server/session";

export async function requireOwner(): Promise<boolean> {
  return hasOwnerSession();
}

/** Constant-time password check against OWNER_PASSWORD. */
export function ownerPasswordMatches(input: string): boolean {
  const a = createHash("sha256").update(input).digest();
  const b = createHash("sha256").update(serverEnv.ownerPassword).digest();
  return timingSafeEqual(a, b);
}
