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

export function smsText(firstName: string, preparerName: string, taxYear: number, url: string) {
  return `Hi ${firstName}, it's ${preparerName}. For your ${taxYear} taxes I still need a few documents. You can snap photos of them here, no account needed: ${url}`;
}
