import { Prisma } from "@prisma/client";
import { db } from "./db";
import { sendEmail } from "./email";
import { linkUrl, tokenOf } from "./links";
import { itemState } from "./status";
import { MAX_AUTO_REMINDERS } from "./checklist";
import { accessFor } from "./billing";
import { logActivity } from "./activity";

type ClientWithStuff = Prisma.ClientGetPayload<{
  include: {
    preparer: { select: { id: true; name: true; trialEndsAt: true; emailVerifiedAt: true; subscriptionStatus: true; seasonPaidUntil: true; currentPeriodEnd: true; cancelAtPeriodEnd: true } };
    items: { include: { _count: { select: { files: true } } } };
    links: true;
  };
}>;

const include = {
  preparer: { select: { id: true, name: true, trialEndsAt: true, emailVerifiedAt: true, subscriptionStatus: true, seasonPaidUntil: true, currentPeriodEnd: true, cancelAtPeriodEnd: true } },
  items: { include: { _count: { select: { files: true } } }, orderBy: { position: "asc" as const } },
  links: { where: { revokedAt: null }, orderBy: { createdAt: "desc" as const }, take: 1 },
};

export function missingItems(c: ClientWithStuff) {
  return c.items.filter((i) => itemState(i) === "missing");
}

function reminderEmail(c: ClientWithStuff, token: string, missing: string[]) {
  const url = linkUrl(token);
  return {
    to: c.email!,
    preparerId: c.preparerId,
    subject: `Reminder: ${c.preparer.name} still needs ${missing.length} document${missing.length === 1 ? "" : "s"} for ${c.taxYear}`,
    text:
      `Hi ${c.firstName},\n\n` +
      `${c.preparer.name} is still waiting on these documents for your ${c.taxYear} taxes:\n\n` +
      missing.map((m) => `  - ${m}`).join("\n") +
      `\n\nYou can take a photo or upload a file here. No account needed:\n${url}\n\n` +
      `If you don't have one of these, open the link and tap "I don't have this".\n\n` +
      `This is reminder ${"{n}"} and goes out until your list is done.\n`,
  };
}

export type ReminderResult = { sent: boolean; reason?: string };

/**
 * Send reminder number (sent count + 1) for the client's live link.
 * Idempotent: the (linkId, sequence) unique row is claimed first, so a retry or
 * a second worker cannot email the same reminder twice.
 */
export async function sendReminder(clientId: string, kind: "AUTO" | "MANUAL", now = new Date()): Promise<ReminderResult> {
  const c = await db.client.findUnique({ where: { id: clientId }, include });
  if (!c) return { sent: false, reason: "No such client" };
  const link = c.links[0];
  if (c.archivedAt) return { sent: false, reason: "Client is archived" };
  if (!accessFor(c.preparer, now).active) return { sent: false, reason: "Account is not active" };
  if (!c.preparer.emailVerifiedAt) return { sent: false, reason: "Confirm your email address first" };
  if (!link || link.revokedAt) return { sent: false, reason: "No live link" };
  if (!link.sentAt) return { sent: false, reason: "Link has not been sent yet" };
  if (!c.email) return { sent: false, reason: "Client has no email address" };
  const missing = missingItems(c);
  if (missing.length === 0) return { sent: false, reason: "Nothing is missing" };

  const sentCount = await db.reminder.count({ where: { linkId: link.id } });
  if (kind === "AUTO") {
    if (!c.remindersEnabled) return { sent: false, reason: "Reminders are off" };
    if (sentCount >= MAX_AUTO_REMINDERS) return { sent: false, reason: "Reminder limit reached" };
    const last = await db.reminder.findFirst({ where: { linkId: link.id }, orderBy: { sequence: "desc" } });
    const since = last?.createdAt ?? link.sentAt;
    if (now.getTime() - since.getTime() < c.reminderGapDays * 86400_000) return { sent: false, reason: "Not due yet" };
  }

  const sequence = sentCount + 1;
  let claim;
  try {
    claim = await db.reminder.create({ data: { clientId, linkId: link.id, sequence, kind } });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      return { sent: false, reason: "This reminder was already sent" };
    }
    throw e;
  }
  try {
    const msg = reminderEmail(c, tokenOf(link), missing.map((m) => m.label));
    msg.text = msg.text.replace("{n}", String(sequence));
    await sendEmail(msg);
    await db.reminder.update({ where: { id: claim.id }, data: { status: "SENT", sentAt: new Date() } });
    await logActivity({ preparerId: c.preparerId, clientId, kind: "REMINDER_SENT", actor: kind === "AUTO" ? "system" : "preparer", detail: `#${sequence} to ${c.email}` });
    return { sent: true };
  } catch (e) {
    // Release the claim so the next run can try again; nothing was delivered.
    await db.reminder.delete({ where: { id: claim.id } }).catch(() => {});
    console.error("reminder send failed for client", clientId);
    return { sent: false, reason: "Email could not be sent" };
  }
}

/** One pass of the reminder rule over every eligible client. Safe to run as often as you like. */
export async function runReminderPass(now = new Date()) {
  const candidates = await db.client.findMany({
    where: {
      archivedAt: null,
      remindersEnabled: true,
      email: { not: null },
      links: { some: { revokedAt: null, sentAt: { not: null } } },
    },
    select: { id: true },
  });
  let sent = 0;
  for (const c of candidates) {
    const r = await sendReminder(c.id, "AUTO", now);
    if (r.sent) sent++;
  }
  return { checked: candidates.length, sent };
}
