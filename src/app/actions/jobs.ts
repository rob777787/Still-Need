"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireOwner, requirePreparer } from "@/lib/auth";
import { cardsEnabled, ONE_CENTS, payWithPlan, stripe } from "@/lib/billing";
import { stripeCustomer } from "@/lib/customer";
import { draftFromNotes, draftingEnabled } from "@/lib/draft";
import { sendEmail } from "@/lib/email";
import { env } from "@/lib/env";
import { readProposal } from "@/lib/jobs";
import { checkProposal, hasSsn, proposalSchema, type Proposal } from "@/lib/proposal";
import { rateLimit, limits } from "@/lib/ratelimit";
import { storage } from "@/lib/storage";

const NO_SSN = "That looks like a Social Security number. Take it out. We never need one.";

async function tellOwner(subject: string, text: string) {
  const to = process.env.OWNER_EMAIL?.trim().toLowerCase();
  if (!to) return;
  const owner = await db.preparer.findUnique({ where: { email: to }, select: { id: true } });
  await sendEmail({ to, subject, text, preparerId: owner?.id }).catch(() => console.error("owner email failed"));
}

/* ---------- contractor ---------- */

export async function createJobAction(input: { customerName: string; address: string; notes: string }): Promise<{ error: string } | { id: string }> {
  const p = await requirePreparer();
  const parsed = z
    .object({
      customerName: z.string().trim().min(1, "Enter your customer's name.").max(80),
      address: z.string().trim().min(1, "Enter the job address.").max(160),
      notes: z.string().trim().min(20, "Tell us a bit more about the job and your prices.").max(6000, "That's too long. Keep it under 6,000 characters."),
    })
    .safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  if (hasSsn(Object.values(parsed.data).join("\n"))) return { error: NO_SSN };
  if (!(await rateLimit("job", p.id, limits.job.limit, limits.job.window))) return { error: "That's a lot of jobs in an hour. Try again a little later." };
  const job = await db.job.create({ data: { ...parsed.data, preparerId: p.id } });
  await tellOwner(`New job from ${p.company ?? p.name}`, `${p.company ?? p.name} sent a job for ${job.customerName}.\n\nOpen it: ${env.appUrl()}/desk/${job.id}\n`);
  revalidatePath("/dashboard");
  return { id: job.id };
}

export type JobState = { error?: string; notice?: string } | undefined;

export async function askChangeAction(jobId: string, _: JobState, form: FormData): Promise<JobState> {
  const p = await requirePreparer();
  const note = z.string().trim().min(3, "Say what should change.").max(2000).safeParse(form.get("note"));
  if (!note.success) return { error: note.error.issues[0].message };
  if (hasSsn(note.data)) return { error: NO_SSN };
  const r = await db.job.updateMany({ where: { id: jobId, preparerId: p.id, status: "READY" }, data: { status: "CHANGES", changeNote: note.data } });
  if (!r.count) return { error: "This proposal is already being worked on." };
  await tellOwner(`Change asked by ${p.company ?? p.name}`, `${note.data}\n\nOpen it: ${env.appUrl()}/desk/${jobId}\n`);
  revalidatePath(`/jobs/${jobId}`);
  return { notice: "Sent. We'll email you when the new version is ready." };
}

export async function payForJobAction(jobId: string) {
  const p = await requirePreparer();
  const job = await db.job.findFirst({ where: { id: jobId, preparerId: p.id } });
  if (!job || job.status !== "READY" || job.paidAt || !cardsEnabled()) redirect(`/jobs/${jobId}`);
  const session = await stripe().checkout.sessions.create({
    mode: "payment",
    customer: await stripeCustomer(p),
    client_reference_id: p.id,
    line_items: [{ quantity: 1, price_data: { currency: "usd", unit_amount: ONE_CENTS, product_data: { name: `Proposal for ${job.customerName}` } } }],
    metadata: { kind: "proposal", jobId: job.id },
    success_url: `${env.appUrl()}/jobs/${job.id}?paid=1`,
    cancel_url: `${env.appUrl()}/jobs/${job.id}`,
  });
  redirect(session.url!);
}

export async function usePlanAction(jobId: string) {
  const p = await requirePreparer();
  await payWithPlan(p.id, jobId);
  revalidatePath(`/jobs/${jobId}`);
}

export async function deleteJobAction(jobId: string) {
  const p = await requirePreparer();
  const job = await db.job.findFirst({ where: { id: jobId, preparerId: p.id }, include: { photos: true } });
  if (job) {
    for (const f of job.photos) await storage().remove(f.storageKey);
    await db.job.delete({ where: { id: job.id } });
  }
  revalidatePath("/dashboard");
  redirect("/dashboard");
}

/* ---------- desk (owner only) ---------- */

export type DeskResult = { error?: string; ok?: boolean };

async function save(jobId: string, input: unknown): Promise<{ error: string } | { draft: Proposal }> {
  const parsed = proposalSchema.safeParse(input);
  if (!parsed.success) return { error: `Couldn't save: ${parsed.error.issues[0].path.join(" ")} ${parsed.error.issues[0].message}` };
  const draft = { ...parsed.data, time: parsed.data.time.filter(Boolean), excluded: parsed.data.excluded.filter(Boolean) };
  const r = await db.job.updateMany({ where: { id: jobId }, data: { draft } });
  return r.count ? { draft } : { error: "This job was deleted." };
}

export async function saveDraftAction(jobId: string, input: unknown): Promise<DeskResult> {
  await requireOwner();
  const r = await save(jobId, input);
  if ("error" in r) return r;
  revalidatePath(`/desk/${jobId}`);
  return { ok: true };
}

/** Save, check, and make this the version the contractor sees. */
export async function sendToContractorAction(jobId: string, input: unknown): Promise<DeskResult> {
  await requireOwner();
  const r = await save(jobId, input);
  if ("error" in r) return r;
  const job = await db.job.findUniqueOrThrow({ where: { id: jobId }, include: { preparer: true } });
  const { stop } = checkProposal(r.draft, `${job.notes}\n${job.changeNote ?? ""}`, job.preparer.license);
  if (stop.length) return { error: stop[0] };
  await db.job.update({ where: { id: jobId }, data: { sent: r.draft, sentAt: new Date(), status: "READY" } });
  await sendEmail({
    to: job.preparer.email,
    preparerId: job.preparerId,
    subject: `Your proposal for ${job.customerName} is ready`,
    text: `Look it over, check every price, and send it to your customer:\n\n${env.appUrl()}/jobs/${jobId}\n`,
  }).catch(() => console.error("ready email failed"));
  revalidatePath("/desk");
  revalidatePath(`/desk/${jobId}`);
  return { ok: true };
}

export async function draftAction(jobId: string): Promise<{ error: string } | { proposal: Proposal; questions: string[] }> {
  const p = await requireOwner();
  if (!draftingEnabled()) return { error: "Drafting isn't set up yet." };
  if (!(await rateLimit("draft", p.id, limits.draft.limit, limits.draft.window))) return { error: "Too many drafts in an hour. Try again later." };
  const job = await db.job.findUniqueOrThrow({ where: { id: jobId } });
  try {
    return await draftFromNotes(job);
  } catch (e) {
    console.error("draft failed", (e as Error).name);
    return { error: "The draft didn't come through. Try again, or fill it in by hand." };
  }
}

/** Paid by cash, Zelle or anything outside the site. */
export async function markPaidAction(jobId: string) {
  await requireOwner();
  const job = await db.job.findUniqueOrThrow({ where: { id: jobId } });
  if (readProposal(job.sent)) await db.job.updateMany({ where: { id: jobId, paidAt: null }, data: { paidAt: new Date(), paidVia: "DESK" } });
  revalidatePath(`/desk/${jobId}`);
}
