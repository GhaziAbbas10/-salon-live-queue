import "server-only";
import { jwtVerify, SignJWT } from "jose";
import { cookies } from "next/headers";
import { serverEnv } from "@/lib/env.server";

// Signed, httpOnly session cookies (HS256 JWT via jose). Staff cookies are
// scoped to one salon: their path is /s/<slug> and they carry the salon id.

export const STAFF_SESSION_SECONDS = 12 * 60 * 60;
export const OWNER_SESSION_SECONDS = 12 * 60 * 60;

type SessionPayload = { role: "staff"; salonId: string } | { role: "owner" };

const secretKey = () => new TextEncoder().encode(serverEnv.sessionSecret);

async function sign(payload: SessionPayload, maxAgeSeconds: number): Promise<string> {
  return new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${maxAgeSeconds}s`)
    .sign(secretKey());
}

async function verify(token: string | undefined): Promise<SessionPayload | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secretKey(), { algorithms: ["HS256"] });
    return payload as unknown as SessionPayload;
  } catch {
    return null;
  }
}

const cookieBase = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
};

const staffCookieName = (slug: string) => `slq_staff_${slug}`;

export async function startStaffSession(slug: string, salonId: string): Promise<void> {
  (await cookies()).set(staffCookieName(slug), await sign({ role: "staff", salonId }, STAFF_SESSION_SECONDS), {
    ...cookieBase,
    path: `/s/${slug}`,
    maxAge: STAFF_SESSION_SECONDS,
  });
}

export async function endStaffSession(slug: string): Promise<void> {
  (await cookies()).set(staffCookieName(slug), "", { ...cookieBase, path: `/s/${slug}`, maxAge: 0 });
}

/** The salon id this request has a valid staff session for, if it matches `salonId`. */
export async function hasStaffSession(slug: string, salonId: string): Promise<boolean> {
  const session = await verify((await cookies()).get(staffCookieName(slug))?.value);
  return session?.role === "staff" && session.salonId === salonId;
}

const OWNER_COOKIE = "slq_owner";

export async function startOwnerSession(): Promise<void> {
  (await cookies()).set(OWNER_COOKIE, await sign({ role: "owner" }, OWNER_SESSION_SECONDS), {
    ...cookieBase,
    path: "/",
    maxAge: OWNER_SESSION_SECONDS,
  });
}

export async function endOwnerSession(): Promise<void> {
  (await cookies()).set(OWNER_COOKIE, "", { ...cookieBase, path: "/", maxAge: 0 });
}

export async function hasOwnerSession(): Promise<boolean> {
  const session = await verify((await cookies()).get(OWNER_COOKIE)?.value);
  return session?.role === "owner";
}
