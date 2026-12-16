import { db } from "./db";
import { sendEmail } from "./email";
import { env } from "./env";
import { itemState } from "./status";
import { projectName } from "./links";

const QUIET_MINUTES = 30;

/**
 * Tell the preparer about client uploads without flooding them:
 * one email when the list is complete, otherwise at most one per client every 30 minutes.
 */
export async function notifyPreparerOfUpload(clientId: string, itemJustReceived: boolean) {
  const c = await db.client.findUnique({
    where: { id: clientId },
    include: { preparer: { select: { id: true, email: true, notifyUploads: true, emailVerifiedAt: true } }, items: { include: { _count: { select: { files: true } } } } },
  });
  if (!c || !c.preparer.notifyUploads || !c.preparer.emailVerifiedAt) return;
  const states = c.items.map(itemState);
  const missing = states.filter((s) => s === "missing").length;
  // "Complete" only when this upload is the one that finished the list.
  const complete = itemJustReceived && missing === 0 && states.some((s) => s !== "not_needed");
  const now = new Date();
  if (!complete && c.lastNotifiedAt && now.getTime() - c.lastNotifiedAt.getTime() < QUIET_MINUTES * 60_000) return;
  // Claim the window so concurrent uploads don't both email.
  const claimed = await db.client.updateMany({
    where: complete ? { id: c.id } : { id: c.id, OR: [{ lastNotifiedAt: null }, { lastNotifiedAt: { lt: new Date(now.getTime() - QUIET_MINUTES * 60_000) } }] },
    data: { lastNotifiedAt: now },
  });
  if (claimed.count === 0) return;
  const name = `${c.firstName} ${c.lastName}`;
  await sendEmail({
    to: c.preparer.email,
    preparerId: c.preparer.id,
    subject: complete ? `${name} sent everything` : `${name} sent you something`,
    text: complete
      ? `${name} has sent everything on their list for ${projectName(c)}. Reminders have stopped.\n\nOpen the client: ${env.appUrl()}/clients/${c.id}\n`
      : `${name} sent files or answers for ${projectName(c)}. ${missing} item${missing === 1 ? " is" : "s are"} still missing.\n\nOpen the client: ${env.appUrl()}/clients/${c.id}\n`,
  }).catch(() => console.error("upload notification failed"));
}
