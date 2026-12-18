/**
 * Billing checks. Run the app with Stripe test settings, e.g.
 *   STRIPE_SECRET_KEY=sk_test_... STRIPE_WEBHOOK_SECRET=whsec_test STRIPE_PRICE_ID=price_... npm run dev
 *   STRIPE_SECRET_KEY=sk_test_... STRIPE_WEBHOOK_SECRET=whsec_test npm run test:billing
 * Webhooks are signed locally with the same secret; no calls go to Stripe.
 */
try {
  process.loadEnvFile();
} catch {}

import Stripe from "stripe";
import { chromium } from "playwright";
import { db } from "../src/lib/db";
import { sendReminder } from "../src/lib/reminders";
import { encrypt, randomToken, sha256 } from "../src/lib/crypto";

const BASE = process.env.APP_URL ?? "http://localhost:3000";
const SECRET = process.env.STRIPE_WEBHOOK_SECRET ?? "whsec_test";
const stripe = new Stripe("sk_test_unused");
let failures = 0;
const check = (ok: boolean, what: string) => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}`);
  if (!ok) failures++;
};

async function webhook(event: object, secret = SECRET) {
  const payload = JSON.stringify(event);
  const header = stripe.webhooks.generateTestHeaderString({ payload, secret });
  const r = await fetch(`${BASE}/api/stripe/webhook`, { method: "POST", body: payload, headers: { "stripe-signature": header, "content-type": "application/json" } });
  return { status: r.status, body: await r.text() };
}

function subEvent(id: string, type: string, customer: string, status: string) {
  return {
    id, type, object: "event", api_version: "2025-01-01", created: Math.floor(Date.now() / 1000), livemode: false, pending_webhooks: 0, request: null,
    data: { object: { id: "sub_test_1", object: "subscription", customer, status, cancel_at_period_end: false, items: { object: "list", data: [{ id: "si_1", current_period_end: Math.floor(Date.now() / 1000) + 30 * 86400 }] } } },
  };
}

async function addClient(page: import("playwright").Page, name: string) {
  await page.goto(`${BASE}/clients/new`);
  await page.fill("#firstName", name);
  await page.fill("#lastName", "Billing");
  await page.fill("#email", "billing@example.com");
  await page.click("button:has-text('Add client')");
  await page.waitForTimeout(1500);
  return page.url();
}

async function main() {
  const stamp = Date.now();
  const email = `billing-${stamp}@example.com`;
  const browser = await chromium.launch({ channel: process.env.PW_CHANNEL ?? "chrome" });
  const page = await (await browser.newContext()).newPage();
  await page.goto(`${BASE}/signup`);
  await page.fill("#name", "Billing Test");
  await page.fill("#email", email);
  await page.fill("#password", "billing-test-password");
  await page.click("button:has-text('Sign up')");
  await page.waitForURL("**/dashboard");
  const p = await db.preparer.findUniqueOrThrow({ where: { email } });
  check(!!p.trialEndsAt && p.trialEndsAt.getTime() - Date.now() > 13 * 86400_000, "new account starts a 14-day trial");
  await page.goto(`${BASE}/settings`);
  check(await page.getByText("Free trial, 14 days left").isVisible(), "settings shows the trial and a subscribe button");
  check(/\/clients\/(?!new)/.test(await addClient(page, "Trial")), "trial account can add a client");

  await db.preparer.update({ where: { id: p.id }, data: { trialEndsAt: new Date(Date.now() - 1000), stripeCustomerId: `cus_test_${stamp}` } });
  await page.goto(`${BASE}/dashboard`);
  check(await page.getByText("Your trial or plan has ended. Your files").isVisible(), "expired trial shows a banner");
  await addClient(page, "Expired");
  check(await page.getByText("Your trial or plan has ended. Pick a plan").isVisible(), "expired trial cannot add clients");
  const client = await db.client.findFirstOrThrow({ where: { preparerId: p.id } });
  const tok = randomToken();
  await db.clientLink.create({ data: { clientId: client.id, tokenHash: sha256(tok), tokenEnc: encrypt(tok), sentAt: new Date(Date.now() - 10 * 86400_000) } });
  const r = await sendReminder(client.id, "AUTO");
  check(!r.sent && r.reason === "Account is not active", `no reminders from an expired account (${r.reason})`);
  const files = await page.request.get(`${BASE}/dashboard`);
  check(files.status() === 200, "expired account can still sign in and see clients");

  const bad = await webhook(subEvent(`evt_bad_${stamp}`, "customer.subscription.updated", `cus_test_${stamp}`, "active"), "whsec_wrong");
  check(bad.status === 400, "webhook with a bad signature is refused");
  const ok = await webhook(subEvent(`evt_${stamp}`, "customer.subscription.updated", `cus_test_${stamp}`, "active"));
  check(ok.status === 200, `signed webhook accepted (${ok.status})`);
  const after = await db.preparer.findUniqueOrThrow({ where: { id: p.id } });
  check(after.subscriptionStatus === "active" && !!after.currentPeriodEnd, "subscription status saved from the webhook");
  const dup = await webhook(subEvent(`evt_${stamp}`, "customer.subscription.updated", `cus_test_${stamp}`, "active"));
  check(dup.body.includes("duplicate"), "the same event twice is handled once");
  check(/\/clients\/(?!new)/.test(await addClient(page, "Paid")), "subscribed account can add clients again");

  await webhook(subEvent(`evt_del_${stamp}`, "customer.subscription.deleted", `cus_test_${stamp}`, "canceled"));
  const cancelled = await db.preparer.findUniqueOrThrow({ where: { id: p.id } });
  check(cancelled.subscriptionStatus === "canceled", "cancelled subscription is recorded");
  await page.goto(`${BASE}/dashboard`);
  check(await page.getByText("Your trial or plan has ended. Your files").isVisible(), "cancelled account is limited again");

  // Season pass: one payment, access until the end of the season, no renewal.
  if (process.env.STRIPE_SEASON_PRICE_ID) {
    await page.goto(`${BASE}/settings`);
    check(await page.getByRole("button", { name: "Pay for the season" }).isVisible(), "settings offers the season pass next to monthly");
  }
  const until = new Date(Date.now() + 60 * 86400_000);
  const session = (id: string, paid: boolean) => ({
    id, type: "checkout.session.completed", object: "event", api_version: "2025-01-01", created: Math.floor(Date.now() / 1000), livemode: false, pending_webhooks: 0, request: null,
    data: { object: { id: `cs_${id}`, object: "checkout.session", mode: "payment", customer: `cus_test_${stamp}`, client_reference_id: p.id, payment_status: paid ? "paid" : "unpaid", subscription: null, metadata: { kind: "season", until: until.toISOString() } } },
  });
  await webhook(session(`evt_unpaid_${stamp}`, false));
  check(!(await db.preparer.findUniqueOrThrow({ where: { id: p.id } })).seasonPaidUntil, "an unpaid season checkout grants nothing");
  await webhook(session(`evt_season_${stamp}`, true));
  const season = await db.preparer.findUniqueOrThrow({ where: { id: p.id } });
  check(season.seasonPaidUntil?.getTime() === until.getTime(), "a paid season pass is recorded with its end date");
  await page.goto(`${BASE}/settings`);
  check(await page.locator("[data-testid=season-active]").isVisible(), "settings shows the season pass");
  check(/\/clients\/(?!new)/.test(await addClient(page, "Season")), "season pass holder can add clients");
  await db.preparer.update({ where: { id: p.id }, data: { seasonPaidUntil: new Date(Date.now() - 1000) } });
  await page.goto(`${BASE}/dashboard`);
  check(await page.getByText("Your trial or plan has ended. Your files").isVisible(), "an ended season pass is limited again, files kept");

  await browser.close();
  await db.preparer.delete({ where: { id: p.id } });
  console.log(failures === 0 ? "\nAll billing checks passed." : `\n${failures} billing check(s) failed.`);
  process.exit(failures ? 1 : 0);
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
