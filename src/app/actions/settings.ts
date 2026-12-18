"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { endOtherSessions, endSession, hashPassword, requirePreparer, verifyPassword } from "@/lib/auth";
import { accessFor, billingEnabled, seasonEnd, seasonOnSale, stripe } from "@/lib/billing";
import { env } from "@/lib/env";
import { storage } from "@/lib/storage";
import { rateLimit, limits } from "@/lib/ratelimit";
import { logActivity } from "@/lib/activity";
import { sendVerificationEmail } from "@/lib/verify";
import { sendEmail } from "@/lib/email";
import { decrypt } from "@/lib/crypto";
import { newTotpSecret, verifyTotp } from "@/lib/totp";
import { checkSecondFactor, encryptSecret, newBackupCodes } from "@/lib/twostep";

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
  const emailChanged = parsed.data.email !== p.email;
  await db.preparer.update({ where: { id: p.id }, data: { ...parsed.data, ...(emailChanged ? { emailVerifiedAt: null } : {}) } });
  if (emailChanged) {
    await logActivity({ preparerId: p.id, kind: "EMAIL_CHANGED", actor: "preparer" });
    // Tell the old address, in case this wasn't them.
    await sendEmail({ to: p.email, preparerId: p.id, subject: "Your Still Need email was changed", text: `The email on your Still Need account was changed to ${parsed.data.email}. If you didn't do this, reset your password right away and contact support.\n` }).catch(() => {});
    await sendVerificationEmail(p.id, parsed.data.email);
  }
  revalidatePath("/", "layout");
  return { notice: emailChanged ? "Saved. Check your new inbox to confirm the address." : "Saved." };
}

export async function changePasswordAction(_: SettingsState, form: FormData): Promise<SettingsState> {
  const p = await requirePreparer();
  const next = z.string().min(10, "Use at least 10 characters.").max(200).safeParse(form.get("newPassword"));
  if (!next.success) return { error: next.error.issues[0].message };
  if (!(await checkPassword(p.id, form.get("currentPassword")))) return { error: "Your current password is wrong." };
  await db.preparer.update({ where: { id: p.id }, data: { passwordHash: await hashPassword(next.data) } });
  await endOtherSessions(p.id);
  await logActivity({ preparerId: p.id, kind: "PASSWORD_CHANGED", actor: "preparer" });
  return { notice: "Password changed. Any other devices were signed out." };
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

/** One payment that covers the rest of the tax season. Doesn't renew. */
export async function startSeasonCheckoutAction() {
  const p = await requirePreparer();
  const price = process.env.STRIPE_SEASON_PRICE_ID;
  if (!seasonOnSale() || !price) redirect("/settings");
  const access = accessFor(p);
  if (access.kind === "subscribed") redirect("/settings"); // already paying monthly
  const until = seasonEnd();
  let customer = p.stripeCustomerId;
  if (!customer) {
    const c = await stripe().customers.create({ email: p.email, name: p.name, metadata: { preparerId: p.id } });
    customer = c.id;
    await db.preparer.update({ where: { id: p.id }, data: { stripeCustomerId: customer } });
  }
  const session = await stripe().checkout.sessions.create({
    mode: "payment",
    customer,
    client_reference_id: p.id,
    line_items: [{ price, quantity: 1 }],
    metadata: { kind: "season", until: until.toISOString() },
    invoice_creation: { enabled: true },
    allow_promotion_codes: true,
    success_url: `${env.appUrl()}/settings?billing=season`,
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

export async function preferencesAction(_: SettingsState, form: FormData): Promise<SettingsState> {
  const p = await requirePreparer();
  const r = String(form.get("retention") ?? "");
  const retentionMonths = ["6", "12", "24", "36", "60"].includes(r) ? Number(r) : null;
  await db.preparer.update({ where: { id: p.id }, data: { notifyUploads: form.get("notifyUploads") === "on", retentionMonths } });
  revalidatePath("/settings");
  return { notice: "Saved." };
}

/** Step 1 of turning on two-step login: make a secret (not active until confirmed with a code). */
export async function beginTwoStepAction() {
  const p = await requirePreparer();
  if (p.totpEnabledAt) redirect("/settings");
  await db.preparer.update({ where: { id: p.id }, data: { totpSecretEnc: encryptSecret(newTotpSecret()) } });
  redirect("/settings/two-step");
}

export type EnableState = { error?: string; codes?: string[] } | undefined;

/** Step 2: the first code from the app proves it's set up. Returns backup codes, shown once. */
export async function enableTwoStepAction(_: EnableState, form: FormData): Promise<EnableState> {
  const p = await requirePreparer();
  const row = await db.preparer.findUniqueOrThrow({ where: { id: p.id } });
  if (row.totpEnabledAt) return { error: "Two-step login is already on." };
  if (!row.totpSecretEnc) return { error: "Start again from Settings." };
  if (!(await rateLimit("totp-setup", p.id, 10, 900))) return { error: "Too many tries. Wait 15 minutes." };
  if (!verifyTotp(decrypt(row.totpSecretEnc), String(form.get("code") ?? ""))) return { error: "That code didn't match. Check your phone's time is set automatically and try the newest code." };
  await db.preparer.update({ where: { id: p.id }, data: { totpEnabledAt: new Date() } });
  const codes = await newBackupCodes(p.id);
  await logActivity({ preparerId: p.id, kind: "TWO_STEP_ON", actor: "preparer" });
  return { codes };
}

export async function disableTwoStepAction(_: SettingsState, form: FormData): Promise<SettingsState> {
  const p = await requirePreparer();
  if (!(await checkPassword(p.id, form.get("password")))) return { error: "Your password is wrong." };
  if (!(await checkSecondFactor(p.id, String(form.get("code") ?? "")))) return { error: "That code didn't work." };
  await db.$transaction([
    db.preparer.update({ where: { id: p.id }, data: { totpEnabledAt: null, totpSecretEnc: null } }),
    db.backupCode.deleteMany({ where: { preparerId: p.id } }),
  ]);
  await logActivity({ preparerId: p.id, kind: "TWO_STEP_OFF", actor: "preparer" });
  revalidatePath("/settings");
  return { notice: "Two-step login is off." };
}
