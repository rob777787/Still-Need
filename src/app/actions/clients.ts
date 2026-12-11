"use server";

import { revalidatePath } from "next/cache";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { requirePreparer } from "@/lib/auth";
import { DEFAULT_CHECKLIST } from "@/lib/checklist";
import { activeLink, issueLink, linkUrl, tokenOf } from "@/lib/links";
import { sendEmail } from "@/lib/email";
import { storage } from "@/lib/storage";
import { logActivity } from "@/lib/activity";
import { sendReminder } from "@/lib/reminders";
import { accessFor, INACTIVE_MESSAGE } from "@/lib/billing";

export type ActionState = { error?: string; notice?: string } | undefined;

/** Load a client only if it belongs to the signed-in preparer. Everything below goes through this. */
async function owned(clientId: unknown) {
  const p = await requirePreparer();
  if (typeof clientId !== "string" || clientId.length > 64) notFound();
  const client = await db.client.findFirst({ where: { id: clientId, preparerId: p.id } });
  if (!client) notFound();
  return { p, client };
}

async function ownedItem(itemId: unknown) {
  const p = await requirePreparer();
  if (typeof itemId !== "string" || itemId.length > 64) notFound();
  const item = await db.item.findFirst({ where: { id: itemId, client: { preparerId: p.id } }, include: { _count: { select: { files: true } } } });
  if (!item) notFound();
  return { p, item };
}

const done = (clientId: string) => {
  revalidatePath(`/clients/${clientId}`);
  revalidatePath("/dashboard");
};

const clientSchema = z
  .object({
    firstName: z.string().trim().min(1, "First name is required.").max(80),
    lastName: z.string().trim().min(1, "Last name is required.").max(80),
    email: z.union([z.literal(""), z.string().trim().toLowerCase().email("That email address doesn't look right.").max(254)]),
    mobile: z.union([z.literal(""), z.string().trim().regex(/^[+()\d\s.-]{7,25}$/, "That mobile number doesn't look right.")]),
    taxYear: z.coerce.number().int().min(2000).max(2100),
  })
  .refine((v) => v.email || v.mobile, { message: "Add an email or a mobile number (or both)." });

export async function createClientAction(_: ActionState, form: FormData): Promise<ActionState> {
  const p = await requirePreparer();
  if (!accessFor(p).active) return { error: INACTIVE_MESSAGE };
  const parsed = clientSchema.safeParse({
    firstName: form.get("firstName"),
    lastName: form.get("lastName"),
    email: form.get("email") ?? "",
    mobile: form.get("mobile") ?? "",
    taxYear: form.get("taxYear"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const picked = form.getAll("items").map(String).filter((l) => DEFAULT_CHECKLIST.includes(l));
  const extra = String(form.get("extra") ?? "")
    .split("\n")
    .map((s) => s.trim().slice(0, 100))
    .filter(Boolean);
  const labels = [...picked, ...extra];
  if (labels.length === 0) return { error: "Pick at least one document." };
  const d = parsed.data;
  const client = await db.client.create({
    data: {
      preparerId: p.id,
      firstName: d.firstName,
      lastName: d.lastName,
      email: d.email || null,
      mobile: d.mobile || null,
      taxYear: d.taxYear,
      items: { create: labels.map((label, position) => ({ label, position })) },
    },
  });
  revalidatePath("/dashboard");
  redirect(`/clients/${client.id}`);
}

export async function updateClientAction(_: ActionState, form: FormData): Promise<ActionState> {
  const { client } = await owned(form.get("clientId"));
  const parsed = clientSchema.safeParse({
    firstName: form.get("firstName"),
    lastName: form.get("lastName"),
    email: form.get("email") ?? "",
    mobile: form.get("mobile") ?? "",
    taxYear: form.get("taxYear"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;
  await db.client.update({
    where: { id: client.id },
    data: { firstName: d.firstName, lastName: d.lastName, email: d.email || null, mobile: d.mobile || null, taxYear: d.taxYear },
  });
  done(client.id);
  return { notice: "Saved." };
}

/* ---------- checklist ---------- */

export async function addItemAction(form: FormData) {
  const { client } = await owned(form.get("clientId"));
  const label = String(form.get("label") ?? "").trim().slice(0, 100);
  if (!label) return;
  const max = await db.item.aggregate({ where: { clientId: client.id }, _max: { position: true } });
  await db.item.create({ data: { clientId: client.id, label, position: (max._max.position ?? 0) + 1 } });
  done(client.id);
}

export async function renameItemAction(form: FormData) {
  const { item } = await ownedItem(form.get("itemId"));
  const label = String(form.get("label") ?? "").trim().slice(0, 100);
  if (!label) return;
  await db.item.update({ where: { id: item.id }, data: { label } });
  done(item.clientId);
}

export async function removeItemAction(form: FormData) {
  const { item } = await ownedItem(form.get("itemId"));
  // Never throw away a client's upload by removing its row. Mark it "not needed" instead.
  if (item._count.files > 0) return;
  await db.item.delete({ where: { id: item.id } });
  done(item.clientId);
}

export async function setOverrideAction(form: FormData) {
  const { item } = await ownedItem(form.get("itemId"));
  const v = String(form.get("override") ?? "");
  const override = v === "NOT_NEEDED" || v === "IN_PERSON" ? v : null;
  await db.item.update({ where: { id: item.id }, data: { override } });
  done(item.clientId);
}

export async function clearDoesNotHaveAction(form: FormData) {
  const { item } = await ownedItem(form.get("itemId"));
  await db.item.update({ where: { id: item.id }, data: { clientDoesNotHave: null } });
  done(item.clientId);
}

/** Permanently delete one uploaded file (e.g. the client sent the wrong thing). */
export async function deleteFileAction(form: FormData) {
  const p = await requirePreparer();
  const id = form.get("fileId");
  if (typeof id !== "string") notFound();
  const f = await db.storedFile.findFirst({ where: { id, preparerId: p.id } });
  if (!f) notFound();
  await db.storedFile.delete({ where: { id: f.id } });
  await storage().remove(f.storageKey);
  await logActivity({ preparerId: p.id, clientId: f.clientId, kind: "FILE_DELETED", actor: "preparer", detail: f.originalName });
  done(f.clientId);
}

/* ---------- link ---------- */

export async function createLinkAction(form: FormData) {
  const { p, client } = await owned(form.get("clientId"));
  if (client.archivedAt || !accessFor(p).active) return;
  await issueLink(client.id);
  await logActivity({ preparerId: p.id, clientId: client.id, kind: "LINK_CREATED", actor: "preparer" });
  done(client.id);
}

/** Revoke the live link and issue a new one. The old token stops resolving immediately. */
export async function revokeLinkAction(form: FormData) {
  const { p, client } = await owned(form.get("clientId"));
  // Revoking always works. A replacement link is issued only for an active account.
  if (client.archivedAt || !accessFor(p).active) {
    await db.clientLink.updateMany({ where: { clientId: client.id, revokedAt: null }, data: { revokedAt: new Date() } });
  } else {
    await issueLink(client.id);
  }
  await logActivity({ preparerId: p.id, clientId: client.id, kind: "LINK_REVOKED", actor: "preparer" });
  done(client.id);
}

/** Copying the link or the text counts as sending it; that starts the reminder clock. */
export async function markLinkSentAction(clientId: string) {
  const { client } = await owned(clientId);
  const link = await activeLink(client.id);
  if (link && !link.sentAt) await db.clientLink.update({ where: { id: link.id }, data: { sentAt: new Date() } });
  done(client.id);
}

export async function emailLinkAction(_: ActionState, form: FormData): Promise<ActionState> {
  const { p, client } = await owned(form.get("clientId"));
  if (!accessFor(p).active) return { error: INACTIVE_MESSAGE };
  if (!p.emailVerifiedAt) return { error: "Confirm your email address first (check your inbox). Until then, use Copy link or Copy text." };
  const link = await activeLink(client.id);
  if (!link) return { error: "Create a link first." };
  if (!client.email) return { error: "This client has no email address. Use Copy text instead." };
  const items = await db.item.findMany({
    where: { clientId: client.id, override: null, files: { none: {} } },
    orderBy: { position: "asc" },
  });
  try {
    await sendEmail({
      to: client.email,
      preparerId: p.id,
      subject: `${p.name}: documents needed for your ${client.taxYear} taxes`,
      text:
        `Hi ${client.firstName},\n\n` +
        `To get started on your ${client.taxYear} taxes, ${p.name} needs these documents:\n\n` +
        items.map((i) => `  - ${i.label}`).join("\n") +
        `\n\nOpen this private link on your phone and take a photo of each one. No account or password needed:\n` +
        `${linkUrl(tokenOf(link))}\n\nThe link is just for you, so please don't forward it.\n`,
    });
  } catch {
    return { error: "The email could not be sent. Try again, or use Copy link." };
  }
  if (!link.sentAt) await db.clientLink.update({ where: { id: link.id }, data: { sentAt: new Date() } });
  await logActivity({ preparerId: p.id, clientId: client.id, kind: "LINK_EMAILED", actor: "preparer", detail: client.email });
  done(client.id);
  return { notice: `Emailed to ${client.email}.` };
}

/* ---------- reminders ---------- */

export async function reminderSettingsAction(form: FormData) {
  const { client } = await owned(form.get("clientId"));
  const gap = Math.round(Number(form.get("gap")));
  await db.client.update({
    where: { id: client.id },
    data: {
      remindersEnabled: form.get("enabled") === "on",
      reminderGapDays: Number.isFinite(gap) && gap >= 1 && gap <= 30 ? gap : client.reminderGapDays,
    },
  });
  done(client.id);
}

export async function sendReminderNowAction(_: ActionState, form: FormData): Promise<ActionState> {
  const { p, client } = await owned(form.get("clientId"));
  if (!accessFor(p).active) return { error: INACTIVE_MESSAGE };
  const r = await sendReminder(client.id, "MANUAL");
  done(client.id);
  return r.sent ? { notice: "Reminder sent." } : { error: r.reason };
}

/* ---------- archive ---------- */

export async function archiveAction(form: FormData) {
  const { p, client } = await owned(form.get("clientId"));
  const archive = form.get("archive") === "1";
  await db.client.update({ where: { id: client.id }, data: { archivedAt: archive ? new Date() : null } });
  await logActivity({ preparerId: p.id, clientId: client.id, kind: archive ? "CLIENT_ARCHIVED" : "CLIENT_UNARCHIVED", actor: "preparer" });
  done(client.id);
}
