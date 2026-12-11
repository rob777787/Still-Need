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

let client: Stripe | null = null;
export function stripe(): Stripe {
  if (!process.env.STRIPE_SECRET_KEY) throw new Error("Stripe is not configured");
  client ??= new Stripe(process.env.STRIPE_SECRET_KEY);
  return client;
}

type BillingFields = {
  trialEndsAt: Date | null;
  subscriptionStatus: string | null;
  currentPeriodEnd: Date | null;
  cancelAtPeriodEnd: boolean;
};

export type Access =
  | { active: true; kind: "free" }
  | { active: true; kind: "trial"; daysLeft: number }
  | { active: true; kind: "subscribed"; status: string }
  | { active: false; kind: "expired" };

const PAID = new Set(["active", "trialing", "past_due"]);

export function accessFor(p: BillingFields, now = new Date()): Access {
  if (!billingEnabled()) return { active: true, kind: "free" };
  if (p.subscriptionStatus && PAID.has(p.subscriptionStatus)) return { active: true, kind: "subscribed", status: p.subscriptionStatus };
  if (p.trialEndsAt && p.trialEndsAt > now) {
    return { active: true, kind: "trial", daysLeft: Math.max(1, Math.ceil((p.trialEndsAt.getTime() - now.getTime()) / 86400_000)) };
  }
  return { active: false, kind: "expired" };
}

export const INACTIVE_MESSAGE = "Your trial has ended. Subscribe in Settings to add clients and send links. Your files stay available.";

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
