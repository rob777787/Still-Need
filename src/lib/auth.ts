import "server-only";
import { hash, verify } from "@node-rs/argon2";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { db } from "./db";
import { randomToken, sha256 } from "./crypto";
import { env } from "./env";

export const SESSION_COOKIE = env.isProd ? "__Host-sn_session" : "sn_session";
const SESSION_DAYS = 30;

export function hashPassword(pw: string) {
  // argon2id with library defaults (m=19456 KiB, t=2, p=1), the OWASP baseline.
  return hash(pw);
}

export async function verifyPassword(stored: string, pw: string) {
  try {
    return await verify(stored, pw);
  } catch {
    return false;
  }
}

// A real hash to compare against when the email is unknown, so timing does not reveal accounts.
let dummyHash: Promise<string> | null = null;
export function dummyVerify(pw: string) {
  dummyHash ??= hash("still-need-dummy-password");
  return dummyHash.then((h) => verifyPassword(h, pw));
}

export async function startSession(preparerId: string) {
  const token = randomToken(32);
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86400_000);
  await db.session.create({ data: { tokenHash: sha256(token), preparerId, expiresAt } });
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: env.isProd,
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

export async function endSession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await db.session.deleteMany({ where: { tokenHash: sha256(token) } });
  jar.delete(SESSION_COOKIE);
}

export const currentPreparer = cache(async () => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token || token.length > 200) return null;
  const session = await db.session.findUnique({
    where: { tokenHash: sha256(token) },
    include: {
      preparer: {
        select: { id: true, email: true, name: true, trialEndsAt: true, subscriptionStatus: true, currentPeriodEnd: true, cancelAtPeriodEnd: true, stripeCustomerId: true },
      },
    },
  });
  if (!session || session.expiresAt < new Date()) return null;
  return session.preparer;
});

/** Every preparer page and action calls this, and every query is then scoped by the returned id. */
export async function requirePreparer() {
  const p = await currentPreparer();
  if (!p) redirect("/login");
  return p;
}
