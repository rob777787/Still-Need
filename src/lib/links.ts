import { db } from "./db";
import { decrypt, encrypt, randomToken, sha256 } from "./crypto";
import { env } from "./env";

export function linkUrl(token: string) {
  return `${env.appUrl()}/c/${token}`;
}

/** The one live (not revoked) link for a client, if any. */
export function activeLink(clientId: string) {
  return db.clientLink.findFirst({ where: { clientId, revokedAt: null }, orderBy: { createdAt: "desc" } });
}

export function tokenOf(link: { tokenEnc: string }) {
  return decrypt(link.tokenEnc);
}

/** Revokes any live link and creates a new one. The old link stops working at once. */
export async function issueLink(clientId: string) {
  const token = randomToken(32); // 256 bits
  return db.$transaction(async (tx) => {
    await tx.clientLink.updateMany({ where: { clientId, revokedAt: null }, data: { revokedAt: new Date() } });
    const link = await tx.clientLink.create({ data: { clientId, tokenHash: sha256(token), tokenEnc: encrypt(token) } });
    return { link, token };
  });
}

/** Resolve a token from a URL to its client. Returns null for unknown or revoked tokens, or archived clients. */
export async function resolveToken(token: string) {
  if (!/^[A-Za-z0-9_-]{40,64}$/.test(token)) return null;
  const link = await db.clientLink.findUnique({
    where: { tokenHash: sha256(token) },
    include: { client: { include: { preparer: { select: { id: true, name: true } } } } },
  });
  if (!link || link.revokedAt || link.client.archivedAt) return null;
  return link;
}

/** What the client's work is called in messages: their project name, or "your website". */
export function projectName(c: { project?: string | null }) {
  return c.project?.trim() || "your website";
}

export function smsText(firstName: string, designerName: string, project: string | null | undefined, url: string) {
  return `Hi ${firstName}, it's ${designerName}. For ${projectName({ project })} I still need a few things from you. You can upload files and type answers here, no account needed: ${url}`;
}

/** The email that sends a client their private link. Used for single and bulk sends. */
export function requestEmail(designerName: string, c: { firstName: string; project?: string | null }, labels: string[], url: string) {
  const what = projectName(c);
  return {
    subject: `${designerName}: what I need from you for ${what}`,
    text:
      `Hi ${c.firstName},\n\n` +
      `To get going on ${what}, ${designerName} needs these from you:\n\n` +
      labels.map((l) => `  - ${l}`).join("\n") +
      `\n\nOpen this private link to upload files or type your answers. No account or password needed:\n` +
      `${url}\n\nThe link is just for you, so please don't forward it.\n`,
  };
}
