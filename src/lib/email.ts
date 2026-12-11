import { db } from "./db";
import { env } from "./env";

export type Email = { to: string; subject: string; text: string; preparerId?: string | null };

/**
 * Development: the email is written to the server log and stored for /dev/inbox.
 * Production: sent through Resend. Bodies are never logged in production.
 */
export async function sendEmail(msg: Email): Promise<void> {
  if (env.emailProvider() === "log") {
    if (env.isProd) throw new Error("EMAIL_PROVIDER=log is not allowed in production");
    await db.outboundEmail.create({
      data: { to: msg.to, subject: msg.subject, text: msg.text, preparerId: msg.preparerId ?? null },
    });
    console.log(
      `\n──── email (dev, not sent) ────\nTo: ${msg.to}\nSubject: ${msg.subject}\n\n${msg.text}\n───────────────────────────────\n`,
    );
    return;
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${env.resendKey()}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: env.emailFrom(), to: [msg.to], subject: msg.subject, text: msg.text }),
  });
  if (!res.ok) {
    console.error(`email send failed: HTTP ${res.status}`);
    throw new Error("Email could not be sent");
  }
}
