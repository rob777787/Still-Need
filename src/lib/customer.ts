import "server-only";
import { db } from "./db";
import { stripe } from "./billing";

/** This account's Stripe customer, made the first time it is needed. */
export async function stripeCustomer(p: { id: string; email: string; name: string; company: string | null; stripeCustomerId: string | null }): Promise<string> {
  if (p.stripeCustomerId) return p.stripeCustomerId;
  const c = await stripe().customers.create({ email: p.email, name: p.company ?? p.name, metadata: { preparerId: p.id } });
  await db.preparer.update({ where: { id: p.id }, data: { stripeCustomerId: c.id } });
  return c.id;
}
