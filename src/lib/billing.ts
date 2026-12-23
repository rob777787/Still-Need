import Stripe from "stripe";
import { Prisma } from "@prisma/client";
import { db } from "./db";

export const ONE_CENTS = 5_000;
export const PLAN_CENTS = 20_000;
export const PLAN_LIMIT = 10;

/**
 * Card payments are on when Stripe is set up. In production a test key doesn't count:
 * real cards would be declined, so contractors are told to pay Still Need directly instead.
 */
export function cardsEnabled(): boolean {
  const key = process.env.STRIPE_SECRET_KEY;
  return !!key && (process.env.NODE_ENV !== "production" || /^(sk|rk)_live_/.test(key));
}

let client: Stripe | null = null;
export function stripe(): Stripe {
  if (!process.env.STRIPE_SECRET_KEY) throw new Error("Stripe is not configured");
  client ??= new Stripe(process.env.STRIPE_SECRET_KEY);
  return client;
}

type PlanFields = { subscriptionStatus: string | null; planPeriodStart: Date | null };
export const onPlan = (p: PlanFields) => p.subscriptionStatus === "active" && !!p.planPeriodStart;

/** Proposals left this month on the ten-a-month plan. Zero when not on it. */
export async function planLeft(p: PlanFields & { id: string }): Promise<number> {
  if (!onPlan(p)) return 0;
  const used = await db.job.count({ where: { preparerId: p.id, paidVia: "PLAN", paidAt: { gte: p.planPeriodStart! } } });
  return Math.max(0, PLAN_LIMIT - used);
}

/** Use one of the month's ten on a job. The account row is locked so two clicks can't use the same one. */
export async function payWithPlan(preparerId: string, jobId: string): Promise<boolean> {
  return db.$transaction(async (tx) => {
    await tx.$queryRaw(Prisma.sql`SELECT "id" FROM "Preparer" WHERE "id" = ${preparerId} FOR UPDATE`);
    const p = await tx.preparer.findUniqueOrThrow({ where: { id: preparerId } });
    if (!onPlan(p)) return false;
    const used = await tx.job.count({ where: { preparerId, paidVia: "PLAN", paidAt: { gte: p.planPeriodStart! } } });
    if (used >= PLAN_LIMIT) return false;
    const r = await tx.job.updateMany({ where: { id: jobId, preparerId, status: "READY", paidAt: null }, data: { paidAt: new Date(), paidVia: "PLAN" } });
    return r.count === 1;
  });
}

/** A paid Checkout session for one proposal unlocks that proposal. */
export async function recordProposalPayment(s: Stripe.Checkout.Session) {
  if (s.mode !== "payment" || s.metadata?.kind !== "proposal" || s.payment_status !== "paid" || !s.client_reference_id) return;
  await db.job.updateMany({ where: { id: s.metadata.jobId, preparerId: s.client_reference_id, paidAt: null }, data: { paidAt: new Date(), paidVia: "CARD" } });
}

/** Copy a Stripe subscription's state onto the account that owns that customer. */
export async function syncSubscription(sub: Stripe.Subscription) {
  const customerId = typeof sub.customer === "string" ? sub.customer : sub.customer.id;
  const item = sub.items.data[0];
  await db.preparer.updateMany({
    where: { stripeCustomerId: customerId },
    data: {
      subscriptionId: sub.id,
      subscriptionStatus: sub.status,
      // Subscriptions left over from the tax version have no kind and don't count as this plan.
      planPeriodStart: sub.metadata?.kind === "ten" && item ? new Date(item.current_period_start * 1000) : null,
      currentPeriodEnd: item ? new Date(item.current_period_end * 1000) : null,
      cancelAtPeriodEnd: sub.cancel_at_period_end,
    },
  });
}
