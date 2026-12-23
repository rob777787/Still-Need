/** Drives the whole service in a browser: a contractor on a phone, the owner at a desk, and the customer's link. */
import { chromium, type Page } from "playwright";
import { PrismaClient } from "@prisma/client";
import Stripe from "stripe";

const BASE = process.env.APP_URL ?? "http://localhost:3000";
const SHOTS = process.env.SHOTS;
const db = new PrismaClient();
let bad = 0;
const check = (ok: unknown, what: string) => { console.log(`${ok ? "ok  " : "FAIL"} ${what}`); if (!ok) bad++; };
const stamp = Date.now();
const email = `crew${stamp}@example.com`;

const shot = async (p: Page, name: string) => { if (SHOTS) await p.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true }); };
async function login(p: Page, who: string) {
  await p.goto(`${BASE}/login`);
  await p.fill("#email", who);
  await p.fill("#password", "stillneed-demo");
  await p.click("button:has-text('Log in')");
  await p.waitForURL("**/dashboard");
}

async function main() {
  await db.rateLimit.deleteMany();
  const browser = await chromium.launch();
  const phone = await (await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, deviceScaleFactor: 2 })).newPage();
  const desk = await (await browser.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2 })).newPage();
  const errors: string[] = [];
  for (const p of [phone, desk]) p.on("pageerror", (e) => errors.push(e.message));

  // Contractor signs up and sends a job
  await phone.goto(`${BASE}/signup`);
  await phone.fill("#company", "Test Crew Painting");
  await phone.fill("#name", "Test Person");
  await phone.fill("#email", email);
  await phone.fill("#password", "a-long-password");
  await phone.click("button:has-text('Sign up')");
  await phone.waitForURL("**/jobs/new");
  await phone.fill("#customerName", "Pat Example");
  await phone.fill("#address", "9 Test Street, Glendale");
  await phone.fill("#notes", "Interior paint. SSN 123-45-6789. walls 1,400 ceilings 450");
  await phone.click("button:has-text('Send the job')");
  check(await phone.getByText("looks like a Social Security number").isVisible({ timeout: 5000 }).catch(() => false) || (await phone.waitForSelector("text=looks like a Social Security number").then(() => true)), "a Social Security number is refused");
  await phone.fill("#notes", "Interior paint, 2 bedrooms. walls 1,400, ceilings $450. 3 days, can start Jan 11. not moving furniture");
  const pic = await desk.screenshot({ type: "png" });
  await phone.setInputFiles("#photos", [{ name: "a.png", mimeType: "image/png", buffer: pic }, { name: "b.png", mimeType: "image/png", buffer: pic }]);
  await phone.waitForSelector(".photos img >> nth=1");
  await shot(phone, "send-a-job");
  await phone.click("button:has-text('Send the job')");
  await phone.waitForURL(/\/jobs\/c/);
  const id = phone.url().split("/").pop()!;
  check((await phone.locator(".photos img").count()) === 2, "job arrives with both photos");
  check((await db.jobPhoto.findFirstOrThrow({ where: { jobId: id } })).mimeType === "image/jpeg", "photos are remade as JPEG before upload");

  // Owner writes it up
  await login(desk, "owner@stillneed.local");
  await desk.goto(`${BASE}/desk`);
  check(await desk.getByText("Test Crew Painting").first().isVisible(), "job shows on the desk");
  await desk.goto(`${BASE}/desk/${id}`);
  const send = desk.locator("button:has-text('Send to contractor')");
  check(await send.isDisabled(), "an empty proposal can't be sent");
  await desk.fill("#title", "Interior paint proposal");
  await desk.getByLabel("Line 1 name").fill("Paint the walls");
  await desk.getByLabel("Line 1 detail").fill("Two bedrooms, two coats");
  await desk.getByLabel("Line 1 price").fill("1,400");
  await desk.locator(".lines").first().locator("xpath=following::button[normalize-space()='Add a line'][1]").click();
  await desk.getByLabel("Line 2 name").fill("Paint the ceilings");
  await desk.getByLabel("Line 2 price").fill("540");
  await desk.getByLabel("How long it takes 1").fill("Three working days, starting January 11");
  await desk.getByLabel("Not included 1").fill("Moving furniture");
  await desk.click("text=Fill in the usual two payments");
  const checks = desk.getByTestId("checks");
  check((await checks.innerText()).includes("$540 isn't in the contractor's notes"), "a mistyped price is pointed out");
  await desk.getByLabel("Line 2 price").fill("450");
  check((await checks.innerText()).includes("Payments add up to $1,940, but the total is $1,850"), "payments that don't match the total are blocked");
  await desk.click("text=Fill in the usual two payments");
  check((await desk.getByLabel("Payment 1 amount").inputValue()) === "185", "deposit is 10% of the price");
  check((await checks.innerText()).includes("No CSLB license number"), "no license blocks a job over $1,000");
  check(await send.isDisabled(), "send stays blocked without a license");

  await phone.goto(`${BASE}/settings`);
  await phone.fill("#phone", "(213) 555-0100");
  await phone.fill("#city", "Glendale, CA");
  await phone.fill("#license", "1000001");
  await phone.click("text=Save company details");
  await phone.waitForSelector("text=Saved.");
  const logo = await phone.locator(".topbar .logo").screenshot();
  await phone.setInputFiles("input[type=file]", { name: "logo.png", mimeType: "image/png", buffer: logo });
  await phone.waitForSelector("img[alt='Your logo']");

  await desk.click("button:has-text('Save')");
  await desk.waitForSelector("text=Saved.");
  const early = await phone.request.get(`${BASE}/api/jobs/${id}/pdf`);
  check(early.status() === 404, "contractor can't open an unfinished draft");
  check((await phone.request.get(`${BASE}/api/jobs/${id}/pdf?draft=1`)).status() === 404, "contractor can't ask for the draft either");
  await desk.reload();
  await desk.check("input[type=checkbox]");
  check((await checks.innerText()).toLowerCase().includes("the numbers add up"), "clean proposal passes every check");
  await shot(desk, "desk");
  await send.click();
  await desk.waitForSelector("text=Sent. The contractor has an email.");
  check(await db.outboundEmail.findFirst({ where: { to: email, subject: "Your proposal for Pat Example is ready" } }), "contractor is emailed");

  // Contractor looks it over; the share link stays shut until paid
  await phone.goto(`${BASE}/jobs/${id}`);
  check(await phone.getByTestId("pay").isVisible(), "contractor is asked to pay");
  check((await phone.getByTestId("proposal").innerText()).includes("$1,850"), "total shows on the page");
  await shot(phone, "look-it-over");
  const preview = await phone.request.get(`${BASE}/api/jobs/${id}/pdf`);
  check(preview.ok() && (await preview.body()).subarray(0, 5).toString() === "%PDF-", "preview PDF opens");
  check((await desk.request.get(`${BASE}/api/jobs/${id}/pdf`)).ok(), "owner can open it");
  const stranger = await (await browser.newContext()).newPage();
  check((await stranger.request.get(`${BASE}/api/jobs/${id}/pdf`)).status() === 404, "logged-out visitor can't open it");
  await login(stranger, "demo@stillneed.local");
  const photo = await db.jobPhoto.findFirstOrThrow({ where: { jobId: id } });
  for (const u of [`/jobs/${id}`, `/api/jobs/${id}/pdf`, `/api/jobs/${id}/photos/${photo.id}`, "/desk", `/desk/${id}`])
    check((await stranger.request.get(BASE + u)).status() === 404, `another contractor can't open ${u.replace(id, "ID").replace(photo.id, "PHOTO")}`);

  // Change request keeps the old version in place
  await phone.fill("#note", "Make it 4 days");
  await phone.click("text=Ask for this change");
  await phone.waitForSelector("text=Making your change");
  await desk.goto(`${BASE}/desk/${id}`);
  check((await desk.getByTestId("change").innerText()).includes("4 days"), "change shows on the desk");
  await desk.getByLabel("How long it takes 1").fill("Four working days, starting January 11");
  await desk.click("button:has-text('Save')");
  await desk.waitForSelector("text=Saved.");
  await phone.reload();
  check((await phone.getByTestId("proposal").innerText()).includes("Three working days"), "contractor keeps the last sent version while it's edited");
  await desk.click("text=Send the new version");
  await desk.waitForSelector("text=Sent. The contractor has an email.");
  await phone.reload();
  check((await phone.getByTestId("proposal").innerText()).includes("Four working days"), "new version replaces it");

  // Payment
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  const me = await db.preparer.findUniqueOrThrow({ where: { email } });
  if (secret) {
    const stripe = new Stripe("sk_test_x");
    const hook = (type: string, object: object, sig = secret) => {
      const payload = JSON.stringify({ id: `evt_${Math.random().toString(36).slice(2)}`, type, object: "event", created: 1, livemode: false, pending_webhooks: 0, request: null, data: { object } });
      return fetch(`${BASE}/api/stripe/webhook`, { method: "POST", body: payload, headers: { "stripe-signature": stripe.webhooks.generateTestHeaderString({ payload, secret: sig }) } });
    };
    const session = (payment_status: string) => ({ object: "checkout.session", mode: "payment", payment_status, client_reference_id: me.id, customer: `cus_${stamp}`, metadata: { kind: "proposal", jobId: id } });
    const paid = async () => !!(await db.job.findUniqueOrThrow({ where: { id } })).paidAt;
    check((await hook("checkout.session.completed", session("paid"), "whsec_wrong")).status === 400 && !(await paid()), "a forged payment notice is refused");
    await hook("checkout.session.completed", session("unpaid"));
    check(!(await paid()), "an unpaid checkout unlocks nothing");
    await hook("checkout.session.completed", session("paid"));
    check(await paid(), "a $50 payment unlocks the proposal");

    // Ten a month
    const sub = (metadata: object, status = "active") => ({ object: "subscription", id: `sub_${stamp}`, status, customer: `cus_${stamp}`, metadata, cancel_at_period_end: false, items: { data: [{ current_period_start: Math.floor(stamp / 1000) - 60, current_period_end: Math.floor(stamp / 1000) + 2592000 }] } });
    const sent = (await db.job.findUniqueOrThrow({ where: { id } })).sent!;
    const make = (n: number, used: boolean) => db.job.create({ data: { preparerId: me.id, customerName: `Plan ${n}`, address: "x", notes: "x", status: "READY", sent, sentAt: new Date(), ...(used ? { paidAt: new Date(), paidVia: "PLAN" as const } : {}) } });
    const next = await make(0, false);
    await hook("customer.subscription.updated", sub({}));
    await phone.goto(`${BASE}/jobs/${next.id}`);
    check(await phone.getByText("Pay $50").isVisible(), "an old tax-version subscription doesn't count as the plan");
    await hook("customer.subscription.updated", sub({ kind: "ten" }));
    for (let n = 1; n <= 9; n++) await make(n, true);
    await phone.reload();
    await phone.click("text=Use one of your 1 left this month");
    await phone.waitForSelector("[data-testid=share]");
    check(true, "the tenth proposal comes out of the plan");
    const eleventh = await make(11, false);
    await phone.goto(`${BASE}/jobs/${eleventh.id}`);
    check(await phone.getByText("used all ten this month").isVisible(), "the eleventh is $50");
  } else {
    await desk.reload();
    await desk.click("text=Mark $50 as paid");
    await desk.waitForSelector("text=Paid marked by you");
    check(true, "owner can mark it paid");
  }

  await phone.goto(`${BASE}/jobs/${id}`);
  const link = (await phone.getByTestId("sharetext").innerText()).match(/https?:\S+/)![0];
  await shot(phone, "send-it");
  const customer = await fetch(link);
  check(customer.ok && customer.headers.get("content-type") === "application/pdf", "customer opens the PDF from the link, no login");
  check((await fetch(link.slice(0, -1) + (link.endsWith("A") ? "B" : "A"))).status === 404, "a changed link opens nothing");

  await phone.click("summary:has-text('Delete this job')");
  await phone.click("button:has-text('Delete it')");
  await phone.waitForURL("**/dashboard");
  check((await fetch(link)).status === 404, "deleting the job turns the link off");
  for (const u of ["/", "/terms", "/privacy"]) check((await fetch(BASE + u)).ok, `${u} loads`);
  check(errors.length === 0, `no page errors ${errors.join("; ")}`);
  await db.preparer.delete({ where: { email } });
  await browser.close();
  await db.$disconnect();
  console.log(bad ? `${bad} FAILED` : "all passed");
  process.exit(bad ? 1 : 0);
}
main().catch((e) => { console.error(e); process.exit(1); });
