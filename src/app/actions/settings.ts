"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { endSession, hashPassword, requirePreparer, verifyPassword } from "@/lib/auth";
import { billingEnabled, stripe } from "@/lib/billing";
import { env } from "@/lib/env";
import { storage } from "@/lib/storage";
import { rateLimit, limits } from "@/lib/ratelimit";

export type SettingsState = { error?: string; notice?: string } | undefined;

async function checkPassword(preparerId: string, pw: unknown) {
  if (!(await rateLimit("settings-pw", preparerId, limits.login.limit, limits.login.window))) return false;
  const row = await db.preparer.findUniqueOrThrow({ where: { id: preparerId } });
  return typeof pw === "string" && (await verifyPassword(row.passwordHash, pw));
}

export async function updateProfileAction(_: SettingsState, form: FormData): Promise<SettingsState> {
  const p = await requirePreparer();
  const parsed = z
    .object({
      name: z.string().trim().min(1, "Enter your name or practice name.").max(120),
      email: z.string().trim().toLowerCase().email("Enter a valid email address.").max(254),
    })
    .safeParse({ name: form.get("name"), email: form.get("email") });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  if (parsed.data.email !== p.email) {
    if (!(await checkPassword(p.id, form.get("password")))) return { error: "Enter your current password to change your email." };
    const taken = await db.preparer.findUnique({ where: { email: parsed.data.email } });
    if (taken) return { error: "Another account already uses that email." };
  }
  await db.preparer.update({ where: { id: p.id }, data: parsed.data });
  revalidatePath("/", "layout");
  return { notice: "Saved." };
}

export async function changePasswordAction(_: SettingsState, form: FormData): Promise<SettingsState> {
  const p = await requirePreparer();
  const next = z.string().min(10, "Use at least 10 characters.").max(200).safeParse(form.get("newPassword"));
  if (!next.success) return { error: next.error.issues[0].message };
  if (!(await checkPassword(p.id, form.get("currentPassword")))) return { error: "Your current password is wrong." };
  await db.preparer.update({ where: { id: p.id }, data: { passwordHash: await hashPassword(next.data) } });
  return { notice: "Password changed." };
}

export async function startCheckoutAction() {
  const p = await requirePreparer();
  if (!billingEnabled()) redirect("/settings");
  const price = process.env.STRIPE_PRICE_ID;
  if (!price) throw new Error("STRIPE_PRICE_ID is not set");
  let customer = p.stripeCustomerId;
  if (!customer) {
    const c = await stripe().customers.create({ email: p.email, name: p.name, metadata: { preparerId: p.id } });
    customer = c.id;
    await db.preparer.update({ where: { id: p.id }, data: { stripeCustomerId: customer } });
  }
  const session = await stripe().checkout.sessions.create({
    mode: "subscription",
    customer,
    client_reference_id: p.id,
    line_items: [{ price, quantity: 1 }],
    allow_promotion_codes: true,
    success_url: `${env.appUrl()}/settings?billing=success`,
    cancel_url: `${env.appUrl()}/settings`,
  });
  redirect(session.url!);
}

export async function openBillingPortalAction() {
  const p = await requirePreparer();
  if (!billingEnabled() || !p.stripeCustomerId) redirect("/settings");
  const session = await stripe().billingPortal.sessions.create({ customer: p.stripeCustomerId, return_url: `${env.appUrl()}/settings` });
  redirect(session.url);
}

/** Permanently deletes the account, every client, and every stored file. */
export async function deleteAccountAction(_: SettingsState, form: FormData): Promise<SettingsState> {
  const p = await requirePreparer();
  if (String(form.get("confirm") ?? "").trim().toLowerCase() !== p.email) return { error: "Type your email address exactly to confirm." };
  if (!(await checkPassword(p.id, form.get("password")))) return { error: "Your password is wrong." };
  const row = await db.preparer.findUniqueOrThrow({ where: { id: p.id } });
  if (billingEnabled() && row.subscriptionId && row.subscriptionStatus !== "canceled") {
    try {
      await stripe().subscriptions.cancel(row.subscriptionId);
    } catch {
      return { error: "We couldn't cancel your subscription, so nothing was deleted. Try again, or cancel it under Manage billing first." };
    }
  }
  const files = await db.storedFile.findMany({ where: { preparerId: p.id }, select: { storageKey: true } });
  for (const f of files) await storage().remove(f.storageKey);
  await db.preparer.delete({ where: { id: p.id } });
  await endSession();
  redirect("/?deleted=1");
}
