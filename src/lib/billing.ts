import Stripe from "stripe";
import { db } from "./db";

export const TRIAL_DAYS = 14;

/** Billing is on only when Stripe is configured. Local development needs no keys. */
export function billingEnabled(): boolean {
  return !!process.env.STRIPE_SECRET_KEY;
}

export function planLabel(): string {
  return process.env.PLAN_PRICE_LABEL ?? "$29 a month";
}

/** The one-time season pass: on only when its Stripe price is set. */
export function seasonEnabled(): boolean {
  return billingEnabled() && !!process.env.STRIPE_SEASON_PRICE_ID;
}

export function seasonLabel(): string {
  return process.env.SEASON_PRICE_LABEL ?? "$99 for the season";
}

/**
 * The season a pass bought now pays for runs through April 30 (end of day, Pacific).
 * Passes are sold from November 1 through April 15, so nobody pays a season price for a few days.
 */
export function seasonEnd(now = new Date()): Date {
  const year = now.getUTCMonth() <= 3 ? now.getUTCFullYear() : now.getUTCFullYear() + 1;
  return new Date(Date.UTC(year, 4, 1, 7, 0, 0)); // May 1 07:00 UTC = April 30 11:59 PM PDT
}

/** Season dates are shown in Pacific time, where the pass ends at 11:59 PM on April 30. */
export function fmtSeasonDate(d: Date): string {
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "America/Los_Angeles" });
}

export function seasonOnSale(now = new Date()): boolean {
  const m = now.getUTCMonth();
  return seasonEnabled() && (m >= 10 || m < 3 || (m === 3 && now.getUTCDate() <= 15));
}

let client: Stripe | null = null;
export function stripe(): Stripe {
  if (!process.env.STRIPE_SECRET_KEY) throw new Error("Stripe is not configured");
  client ??= new Stripe(process.env.STRIPE_SECRET_KEY);
  return client;
}

type BillingFields = {
  trialEndsAt: Date | null;
  seasonPaidUntil?: Date | null;
  subscriptionStatus: string | null;
  currentPeriodEnd: Date | null;
  cancelAtPeriodEnd: boolean;
};

export type Access =
  | { active: true; kind: "free" }
  | { active: true; kind: "trial"; daysLeft: number }
  | { active: true; kind: "subscribed"; status: string }
  | { active: true; kind: "season"; until: Date; daysLeft: number }
  | { active: false; kind: "expired" };

const PAID = new Set(["active", "trialing", "past_due"]);

export function accessFor(p: BillingFields, now = new Date()): Access {
  if (!billingEnabled()) return { active: true, kind: "free" };
  if (p.subscriptionStatus && PAID.has(p.subscriptionStatus)) return { active: true, kind: "subscribed", status: p.subscriptionStatus };
  if (p.seasonPaidUntil && p.seasonPaidUntil > now) {
    return { active: true, kind: "season", until: p.seasonPaidUntil, daysLeft: Math.ceil((p.seasonPaidUntil.getTime() - now.getTime()) / 86400_000) };
  }
  if (p.trialEndsAt && p.trialEndsAt > now) {
    return { active: true, kind: "trial", daysLeft: Math.max(1, Math.ceil((p.trialEndsAt.getTime() - now.getTime()) / 86400_000)) };
  }
  return { active: false, kind: "expired" };
}

export const INACTIVE_MESSAGE = "Your trial or plan has ended. Pick a plan in Settings to add clients and send links. Your files stay available.";

/** Record a paid season pass from a completed Checkout session. Never shortens a pass already held. */
export async function recordSeasonPass(s: Stripe.Checkout.Session) {
  if (s.mode !== "payment" || s.metadata?.kind !== "season" || s.payment_status !== "paid" || !s.client_reference_id) return;
  const until = new Date(s.metadata.until ?? "");
  if (Number.isNaN(until.getTime())) return;
  const p = await db.preparer.findUnique({ where: { id: s.client_reference_id }, select: { seasonPaidUntil: true } });
  if (!p || (p.seasonPaidUntil && p.seasonPaidUntil >= until)) return;
  await db.preparer.update({ where: { id: s.client_reference_id }, data: { seasonPaidUntil: until } });
}

/** Copy a Stripe subscription's state onto the preparer who owns that customer. */
export async function syncSubscription(sub: Stripe.Subscription) {
  const customerId = typeof sub.customer === "string" ? sub.customer : sub.customer.id;
  const periodEnd = sub.items.data[0]?.current_period_end;
  await db.preparer.updateMany({
    where: { stripeCustomerId: customerId },
    data: {
      subscriptionId: sub.id,
      subscriptionStatus: sub.status,
      currentPeriodEnd: periodEnd ? new Date(periodEnd * 1000) : null,
      cancelAtPeriodEnd: sub.cancel_at_period_end,
    },
  });
}
