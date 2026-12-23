"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { clearChallenge, currentChallenge, dummyVerify, endSession, hashPassword, startLoginChallenge, startSession, verifyPassword } from "@/lib/auth";
import { logActivity } from "@/lib/activity";
import { sendVerificationEmail } from "@/lib/verify";
import { checkSecondFactor } from "@/lib/twostep";
import { rateLimit, limits } from "@/lib/ratelimit";
import { currentIp } from "@/lib/request";
import { randomToken, sha256 } from "@/lib/crypto";
import { sendEmail } from "@/lib/email";
import { env } from "@/lib/env";

export type FormState = { error?: string; notice?: string } | undefined;

const email = z.string().trim().toLowerCase().email("Enter a valid email address.").max(254);
const password = z.string().min(10, "Use at least 10 characters.").max(200, "That password is too long.");

export async function signupAction(_: FormState, form: FormData): Promise<FormState> {
  const ip = await currentIp();
  if (!(await rateLimit("signup", ip, limits.signup.limit, limits.signup.window))) {
    return { error: "Too many attempts. Try again later." };
  }
  const parsed = z
    .object({ name: z.string().trim().min(1, "Enter your name.").max(120), company: z.string().trim().min(1, "Enter your company name.").max(80), email, password })
    .safeParse({ name: form.get("name"), company: form.get("company"), email: form.get("email"), password: form.get("password") });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const exists = await db.preparer.findUnique({ where: { email: parsed.data.email } });
  if (exists) return { error: "An account with that email already exists. Try logging in." };
  const preparer = await db.preparer.create({
    data: {
      name: parsed.data.name,
      company: parsed.data.company,
      email: parsed.data.email,
      passwordHash: await hashPassword(parsed.data.password),
    },
  });
  await sendVerificationEmail(preparer.id, preparer.email);
  await startSession(preparer.id);
  redirect("/jobs/new");
}

export async function loginAction(_: FormState, form: FormData): Promise<FormState> {
  const parsed = z.object({ email, password: z.string().min(1).max(200) }).safeParse({
    email: form.get("email"),
    password: form.get("password"),
  });
  if (!parsed.success) return { error: "Email or password is wrong." };
  const ip = await currentIp();
  const okIp = await rateLimit("login-ip", ip, limits.login.limit * 3, limits.login.window);
  const okAcct = await rateLimit("login-acct", parsed.data.email, limits.login.limit, limits.login.window);
  if (!okIp || !okAcct) return { error: "Too many attempts. Wait 15 minutes and try again." };
  const p = await db.preparer.findUnique({ where: { email: parsed.data.email } });
  const ok = p ? await verifyPassword(p.passwordHash, parsed.data.password) : await dummyVerify(parsed.data.password);
  if (!p || !ok) {
    if (p) await logActivity({ preparerId: p.id, kind: "LOGIN_FAILED", actor: "preparer" });
    return { error: "Email or password is wrong." };
  }
  if (p.totpEnabledAt) {
    await startLoginChallenge(p.id);
    redirect("/login/two-step");
  }
  await startSession(p.id);
  await logActivity({ preparerId: p.id, kind: "LOGIN", actor: "preparer" });
  redirect("/dashboard");
}

export async function twoStepAction(_: FormState, form: FormData): Promise<FormState> {
  const ch = await currentChallenge();
  if (!ch) return { error: "That took too long. Log in again." };
  await db.loginChallenge.update({ where: { id: ch.id }, data: { attempts: { increment: 1 } } });
  const ok = await checkSecondFactor(ch.preparerId, String(form.get("code") ?? ""));
  if (!ok) {
    await logActivity({ preparerId: ch.preparerId, kind: "LOGIN_FAILED", actor: "preparer", detail: "wrong two-step code" });
    return { error: ch.attempts + 1 >= 5 ? "Too many wrong codes. Log in again." : "That code didn't work. Try the newest code in your app." };
  }
  await clearChallenge(ch.id);
  await startSession(ch.preparerId);
  await logActivity({ preparerId: ch.preparerId, kind: "LOGIN", actor: "preparer", detail: ok === "backup" ? "with a backup code" : undefined });
  redirect("/dashboard");
}

export async function resendVerificationAction() {
  const { requirePreparer } = await import("@/lib/auth");
  const p = await requirePreparer();
  if (!p.emailVerifiedAt && (await rateLimit("verify-resend", p.id, 5, 3600))) await sendVerificationEmail(p.id, p.email);
  redirect("/dashboard?verify=sent");
}

export async function logoutAction() {
  await endSession();
  redirect("/login");
}

const GENERIC_RESET = "If that email has an account, a reset link is on its way. It works for one hour.";

export async function forgotAction(_: FormState, form: FormData): Promise<FormState> {
  const ip = await currentIp();
  const parsed = email.safeParse(form.get("email"));
  if (!parsed.success) return { error: "Enter a valid email address." };
  const okIp = await rateLimit("forgot-ip", ip, limits.forgot.limit * 2, limits.forgot.window);
  const okAcct = await rateLimit("forgot-acct", parsed.data, limits.forgot.limit, limits.forgot.window);
  if (!okIp || !okAcct) return { error: "Too many requests. Try again later." };
  const p = await db.preparer.findUnique({ where: { email: parsed.data } });
  if (p) {
    const token = randomToken(32);
    await db.passwordReset.create({
      data: { preparerId: p.id, tokenHash: sha256(token), expiresAt: new Date(Date.now() + 3600_000) },
    });
    await sendEmail({
      to: p.email,
      preparerId: p.id,
      subject: "Reset your Still Need password",
      text:
        `Someone asked to reset the password for your Still Need account.\n\n` +
        `Set a new password here (works once, for one hour):\n${env.appUrl()}/reset-password/${token}\n\n` +
        `If this wasn't you, ignore this email. Your password has not changed.\n`,
    });
  }
  return { notice: GENERIC_RESET };
}

export async function resetAction(_: FormState, form: FormData): Promise<FormState> {
  const token = String(form.get("token") ?? "");
  const parsed = password.safeParse(form.get("password"));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const row = await db.passwordReset.findUnique({ where: { tokenHash: sha256(token) } });
  if (!row || row.usedAt || row.expiresAt < new Date()) {
    return { error: "This reset link is no longer valid. Ask for a new one." };
  }
  await db.$transaction([
    db.passwordReset.update({ where: { id: row.id }, data: { usedAt: new Date() } }),
    db.preparer.update({ where: { id: row.preparerId }, data: { passwordHash: await hashPassword(parsed.data) } }),
    db.session.deleteMany({ where: { preparerId: row.preparerId } }), // log out everywhere
  ]);
  await logActivity({ preparerId: row.preparerId, kind: "PASSWORD_CHANGED", actor: "preparer", detail: "by reset link" });
  const p = await db.preparer.findUniqueOrThrow({ where: { id: row.preparerId } });
  // A reset link alone must not get past two-step login.
  if (p.totpEnabledAt) redirect("/login?reset=1");
  await startSession(row.preparerId);
  redirect("/dashboard");
}
