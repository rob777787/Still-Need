import { db } from "./db";
import { randomToken, sha256 } from "./crypto";
import { sendEmail } from "./email";
import { env } from "./env";

export async function sendVerificationEmail(preparerId: string, email: string) {
  const token = randomToken(32);
  await db.emailVerification.create({ data: { preparerId, email, tokenHash: sha256(token), expiresAt: new Date(Date.now() + 3 * 86400_000) } });
  await sendEmail({
    to: email,
    preparerId,
    subject: "Confirm your email for Still Need",
    text: `Confirm this is your email address so Still Need can tell you when a proposal is ready:\n\n${env.appUrl()}/verify-email/${token}\n\nThe link works for 3 days. If you didn't sign up, ignore this email.\n`,
  });
}

/** Returns true when the token was valid and the address is now verified. */
export async function confirmEmail(token: string): Promise<boolean> {
  const row = await db.emailVerification.findUnique({ where: { tokenHash: sha256(token) } });
  if (!row || row.usedAt || row.expiresAt < new Date()) return false;
  const p = await db.preparer.findUnique({ where: { id: row.preparerId } });
  if (!p || p.email !== row.email) return false; // the address changed since
  await db.$transaction([
    db.emailVerification.update({ where: { id: row.id }, data: { usedAt: new Date() } }),
    db.preparer.update({ where: { id: p.id }, data: { emailVerifiedAt: new Date() } }),
  ]);
  return true;
}
