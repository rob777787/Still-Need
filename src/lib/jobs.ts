import "server-only";
import type { Prisma } from "@prisma/client";
import { db } from "./db";
import { decrypt, encrypt, randomToken, sha256 } from "./crypto";
import { env } from "./env";
import { renderProposal } from "./pdf";
import { proposalSchema, type Proposal } from "./proposal";
import { storage } from "./storage";

export const MAX_PHOTOS = 6;

export function readProposal(v: Prisma.JsonValue | null): Proposal | null {
  const r = proposalSchema.safeParse(v);
  return r.success ? r.data : null;
}

/** Render one version of a job's proposal. */
export async function jobPdf(jobId: string, version: "draft" | "sent", preview: boolean) {
  const job = await db.job.findUniqueOrThrow({
    where: { id: jobId },
    include: { photos: { orderBy: { createdAt: "asc" }, take: MAX_PHOTOS }, preparer: { select: { name: true, company: true, phone: true, city: true, license: true, logoKey: true } } },
  });
  const p = readProposal(version === "draft" ? job.draft : job.sent);
  if (!p) return null;
  const who = job.preparer;
  const photos = p.showPhotos ? await Promise.all(job.photos.map((x) => storage().get(x.storageKey))) : [];
  // A missing logo shouldn't stop a proposal; the company name is still there.
  const logo = who.logoKey ? await storage().get(who.logoKey).catch(() => null) : null;
  const pdf = await renderProposal(p, { company: who.company ?? who.name, phone: who.phone, city: who.city, license: who.license, logo }, { preview, photos });
  const name = `Proposal for ${p.customerName}`.replace(/[^\p{L}\p{N} ._-]/gu, "").trim() + ".pdf";
  return { pdf, name };
}

/** The link a contractor texts to their customer. Made once, then reused. */
export async function shareUrl(jobId: string): Promise<string> {
  const job = await db.job.findUniqueOrThrow({ where: { id: jobId }, select: { shareEnc: true } });
  let token = job.shareEnc ? decrypt(job.shareEnc) : null;
  if (!token) {
    const fresh = randomToken(24);
    const claimed = await db.job.updateMany({ where: { id: jobId, shareHash: null }, data: { shareHash: sha256(fresh), shareEnc: encrypt(fresh) } });
    token = claimed.count ? fresh : decrypt((await db.job.findUniqueOrThrow({ where: { id: jobId } })).shareEnc!);
  }
  return `${env.appUrl()}/p/${token}`;
}
