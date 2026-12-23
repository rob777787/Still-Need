import type Stripe from "stripe";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { recordProposalPayment, stripe, syncSubscription } from "@/lib/billing";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Stripe webhook. Verifies the signature on the raw body; each event is handled once. */
export async function POST(req: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!process.env.STRIPE_SECRET_KEY || !secret) return new Response("Not found", { status: 404 });
  const sig = req.headers.get("stripe-signature");
  if (!sig) return new Response("Missing signature", { status: 400 });
  const raw = await req.text();
  let event: Stripe.Event;
  try {
    event = stripe().webhooks.constructEvent(raw, sig, secret);
  } catch {
    return new Response("Bad signature", { status: 400 });
  }

  try {
    await db.stripeEvent.create({ data: { id: event.id, type: event.type } });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return Response.json({ received: true, duplicate: true });
    throw e;
  }

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const s = event.data.object as Stripe.Checkout.Session;
        const customer = typeof s.customer === "string" ? s.customer : s.customer?.id;
        if (s.client_reference_id && customer) {
          await db.preparer.updateMany({
            where: { id: s.client_reference_id, OR: [{ stripeCustomerId: null }, { stripeCustomerId: customer }] },
            data: { stripeCustomerId: customer },
          });
        }
        await recordProposalPayment(s);
        if (s.subscription) {
          const subId = typeof s.subscription === "string" ? s.subscription : s.subscription.id;
          await syncSubscription(await stripe().subscriptions.retrieve(subId));
        }
        break;
      }
      case "checkout.session.async_payment_succeeded":
        await recordProposalPayment(event.data.object as Stripe.Checkout.Session);
        break;
      case "customer.subscription.created":
      case "customer.subscription.updated":
      case "customer.subscription.deleted":
      case "customer.subscription.paused":
      case "customer.subscription.resumed":
        await syncSubscription(event.data.object as Stripe.Subscription);
        break;
    }
  } catch (e) {
    // Let Stripe retry: forget that we saw this event.
    await db.stripeEvent.delete({ where: { id: event.id } }).catch(() => {});
    console.error("stripe webhook handling failed", event.type, (e as Error).message);
    return new Response("Handler error", { status: 500 });
  }
  return Response.json({ received: true });
}
