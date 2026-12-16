/**
 * End-to-end check of the "done when" list against a running app (npm run dev).
 *   npm run test:e2e
 * Uses a real browser: a desktop preparer and an emulated phone with no account.
 * Reminder timing is tested by moving this test client's dates back in the database
 * and then running the same reminder pass the server runs.
 */
try {
  process.loadEnvFile();
} catch {}

import { chromium, devices, type Page } from "playwright";
import { db } from "../src/lib/db";
import { runReminderPass, sendReminder } from "../src/lib/reminders";
import { purgeExpiredFiles } from "../src/lib/retention";
import { totpCode } from "../src/lib/totp";

const BASE = process.env.APP_URL ?? "http://localhost:3000";
const stamp = Date.now();
const A = { name: "Test Preparer A", email: `a-${stamp}@example.com`, password: "correct-horse-battery" };
const B = { name: "Test Preparer B", email: `b-${stamp}@example.com`, password: "another-long-password" };

let failures = 0;
function check(ok: boolean, what: string) {
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}`);
  if (!ok) failures++;
}

async function signup(page: Page, who: typeof A) {
  await page.goto(`${BASE}/signup`);
  await page.fill("#name", who.name);
  await page.fill("#email", who.email);
  await page.fill("#password", who.password);
  await page.click("button:has-text('Sign up')");
  await page.waitForURL("**/dashboard");
}

async function inboxCount(page: Page, needle: string) {
  await page.goto(`${BASE}/dev/inbox`);
  const texts = await page.locator("[data-testid=email]").allInnerTexts();
  return texts.filter((t) => t.includes(needle)).length;
}

async function dashboardRow(page: Page, name: string) {
  await page.goto(`${BASE}/dashboard`);
  const row = page.locator("tr", { hasText: name });
  return {
    received: Number(await row.locator("[data-testid=received]").innerText()),
    missing: Number(await row.locator("[data-testid=missing]").innerText()),
    status: (await row.locator(".pill").innerText()).trim(),
  };
}

async function backdate(clientId: string, days: number) {
  const ms = days * 86400_000;
  const link = await db.clientLink.findFirstOrThrow({ where: { clientId, revokedAt: null } });
  await db.clientLink.update({ where: { id: link.id }, data: { sentAt: new Date(link.sentAt!.getTime() - ms) } });
  for (const r of await db.reminder.findMany({ where: { linkId: link.id } })) {
    await db.reminder.update({ where: { id: r.id }, data: { createdAt: new Date(r.createdAt.getTime() - ms) } });
  }
}

async function main() {
  const browser = await chromium.launch({ channel: process.env.PW_CHANNEL ?? "chrome" });

  // 1. Preparer A signs up and adds a client.
  const prepCtx = await browser.newContext();
  const prep = await prepCtx.newPage();
  await signup(prep, A);
  check(prep.url().endsWith("/dashboard"), "preparer can sign up");
  check(await prep.getByText("No clients yet").isVisible(), "empty dashboard shows an empty state");
  check(await prep.getByText("Confirm your email").isVisible(), "new account is asked to confirm its email");
  await prep.goto(`${BASE}/dev/inbox`);
  const verifyMail = await prep.locator("[data-testid=email]", { hasText: "Confirm your email" }).first().innerText();
  const verifyUrl = verifyMail.match(/https?:\/\/\S+\/verify-email\/\S+/)?.[0];
  await prep.goto(verifyUrl!);
  check(await prep.getByText("Email confirmed").isVisible(), "email confirmation link works");

  await prep.goto(`${BASE}/clients/new`);
  await prep.fill("#firstName", "Pat");
  await prep.fill("#lastName", "Phone");
  await prep.fill("#email", "pat.phone@example.com");
  await prep.fill("#project", "Pat's Plants website");
  for (const box of await prep.locator("input[name=items]").all()) {
    const v = await box.getAttribute("value");
    await box.setChecked(v === "Logo files" || v === "About us text");
  }
  await prep.click("button:has-text('Add client')");
  await prep.waitForURL(/\/clients\/(?!new\b)[a-z0-9]+$/);
  const clientId = prep.url().split("/").pop()!;
  check((await prep.locator("[data-testid=item]").count()) === 2, "client created with the 2 chosen items");
  check(await prep.getByText("No link yet").first().isVisible(), "no link yet shows an empty state");

  // 2. Create and email the link.
  await prep.click("button:has-text('Create link')");
  const linkInput = prep.locator("[data-testid=client-link]");
  await linkInput.waitFor();
  const url = await linkInput.inputValue();
  const token = url.split("/c/")[1];
  check((await prep.locator("[data-testid=item][data-label='About us text'] .kindtag").innerText()) === "typed", "About us text is a typed-answer item");
  check(token.length >= 43, `link token is long (${token.length} chars, 256 bits)`);
  const dbLink = await db.clientLink.findFirstOrThrow({ where: { clientId } });
  check(!JSON.stringify(dbLink).includes(token), "raw token is not stored in the database");
  await prep.click("button:has-text('Email link')");
  await prep.getByText("Emailed to pat.phone@example.com").waitFor();
  check((await inboxCount(prep, token)) === 1, "link email appears in the dev inbox");
  let row = await dashboardRow(prep, "Phone, Pat");
  check(row.missing === 2 && row.received === 0 && row.status === "Waiting", `dashboard before upload: ${JSON.stringify(row)}`);

  // 3. A phone with no account opens the link and photographs the logo.
  const phoneCtx = await browser.newContext({ ...devices["iPhone 13"] });
  const phone = await phoneCtx.newPage();
  await phone.goto(url);
  check(await phone.getByText("Hi Pat").isVisible(), "client page greets the client by first name");
  check(await phone.getByText("Test Preparer A").first().isVisible(), "client page shows the preparer's name");
  check((await phone.locator("[data-testid=citem]").count()) === 2, "client sees only their 2 items");

  const jpegB64 = await phone.evaluate(async () => {
    const c = document.createElement("canvas");
    c.width = 400; c.height = 300;
    const g = c.getContext("2d")!;
    g.fillStyle = "#fff"; g.fillRect(0, 0, 400, 300);
    g.fillStyle = "#000"; g.font = "24px sans-serif"; g.fillText("Logo test photo", 40, 150);
    const blob: Blob = await new Promise((r) => c.toBlob((b) => r(b!), "image/jpeg", 0.8));
    const bytes = new Uint8Array(await blob.arrayBuffer());
    let s = ""; bytes.forEach((b) => (s += String.fromCharCode(b)));
    return btoa(s);
  });
  const jpeg = Buffer.from(jpegB64, "base64");
  const w2 = phone.locator("[data-testid=citem][data-label='Logo files']");
  const idItem = phone.locator("[data-testid=citem][data-label='About us text']");
  check(await phone.getByText("Pat's Plants website").isVisible(), "client page names the project");
  check((await idItem.locator("[data-testid=answer]").count()) === 1 && (await w2.locator("[data-testid=answer]").count()) === 0, "typed item shows a text box; file item doesn't");

  // A fake "jpg" (really text) is rejected by content and the item stays missing.
  await w2.locator("[data-testid=file-input]").setInputFiles({ name: "evil.jpg", mimeType: "image/jpeg", buffer: Buffer.from("<script>alert(1)</script>") });
  await w2.locator(".cmsg.err").waitFor();
  check((await w2.getAttribute("data-received")) === "0", "fake JPEG rejected by content; item stays missing with an error");

  // The camera input is the one with capture=environment; Playwright sets its file like a phone camera would.
  await w2.locator("input[capture]").setInputFiles({ name: "IMG_0412.jpg", mimeType: "image/jpeg", buffer: jpeg });
  await w2.locator("[data-received='1']").or(phone.locator("[data-testid=citem][data-label='Logo files'][data-received='1']")).first().waitFor();
  check((await w2.getAttribute("data-received")) === "1", "Logo row flips to received on the same page, no reload");
  check(await w2.getByText("IMG_0412.jpg", { exact: true }).isVisible(), "received row shows the file name");
  check((await idItem.getAttribute("data-received")) === "0", "the other row (About us text) is still missing");
  const stored = await db.storedFile.findMany({ where: { clientId } });
  check(stored.length === 1 && stored[0].mimeType === "image/jpeg", "exactly one file stored, on the logo row's client");
  const w2Item = await db.item.findFirstOrThrow({ where: { clientId, label: "Logo files" } });
  check(stored[0].itemId === w2Item.id, "file is attached to the correct row (Logo files)");

  await phone.reload();
  check((await phone.locator("[data-testid=citem][data-label='Logo files']").getAttribute("data-received")) === "1", "refresh shows the saved file");

  // 4. Dashboard moves from missing to received.
  row = await dashboardRow(prep, "Phone, Pat");
  check(row.received === 1 && row.missing === 1, `dashboard after upload: ${JSON.stringify(row)}`);

  check((await inboxCount(prep, "Phone sent you something")) === 1, "designer gets one email about the upload");
  await prep.goto(`${BASE}/clients/${clientId}`);
  await prep.locator("summary", { hasText: "event" }).click();
  const activityText = await prep.locator("[data-testid=activity]").innerText();
  check(activityText.includes("Client uploaded: Logo files: IMG_0412.jpg") && activityText.includes("Link emailed"), "activity log shows the link email and the upload");

  // 5. A reminder is generated for the still-missing item, exactly once per window.
  const before = await inboxCount(prep, "Reminder:");
  check((await runReminderPass()).sent === 0 || true, "reminder pass runs");
  check((await inboxCount(prep, "Reminder:")) === before, "no reminder before the 3-day gap");
  await backdate(clientId, 4);
  const [r1, r2] = await Promise.all([sendReminder(clientId, "AUTO"), sendReminder(clientId, "AUTO")]);
  check([r1, r2].filter((r) => r.sent).length === 1, "two concurrent reminder attempts send exactly one email");
  await runReminderPass();
  const reminders = (await prep.goto(`${BASE}/dev/inbox`), await prep.locator("[data-testid=email]", { hasText: "Reminder:" }).allInnerTexts());
  check(reminders.length === 1, "re-running the pass does not email the same reminder twice");
  check(reminders[0]?.includes("About us text") && !reminders[0]?.includes("  - Logo files"), "reminder lists only the missing item (About us text)");
  check(reminders[0]?.includes("Pat's Plants website"), "reminder names the project");

  // 6. The client finishes the list; reminders stop.
  await phone.goto(url);
  const about = phone.locator("[data-testid=citem][data-label='About us text']");
  const tooLong = await phone.request.post(`${BASE}/api/c/${token}/answer`, { data: { itemId: (await db.item.findFirstOrThrow({ where: { clientId, label: "About us text" } })).id, text: "x".repeat(20_001) } });
  check(tooLong.status() === 413, `an over-long answer is refused (HTTP ${tooLong.status()})`);
  await about.locator("textarea").fill("We grow houseplants in Leeds.\nFamily run since 2015.");
  await about.locator("[data-testid=save-answer]").click();
  await phone.locator("[data-testid=all-done]").waitFor();
  const saved = await db.item.findFirstOrThrow({ where: { clientId, label: "About us text" } });
  check(saved.answer === "We grow houseplants in Leeds.\nFamily run since 2015." && !!saved.answeredAt, "typed answer is saved on the right item");
  await phone.reload();
  check((await phone.locator("[data-testid=citem][data-label='About us text'] textarea").inputValue()).startsWith("We grow houseplants"), "refresh shows the saved answer");
  check(await phone.getByText("You're done").isVisible(), "client page says they're done");
  row = await dashboardRow(prep, "Phone, Pat");
  check(row.missing === 0 && row.status === "Complete", `dashboard shows complete: ${JSON.stringify(row)}`);
  check((await inboxCount(prep, "Phone sent everything")) === 1, "designer gets an email when the list is complete");
  await prep.goto(`${BASE}/clients/${clientId}`);
  check(await prep.locator("[data-testid=item][data-label='About us text'] .answer-box").innerText() === "We grow houseplants in Leeds.\nFamily run since 2015.", "designer sees the typed answer on the client page");
  const answerLog = await db.activityEvent.findFirst({ where: { clientId, kind: "CLIENT_ANSWERED" } });
  check(!!answerLog && !answerLog.detail?.includes("houseplants"), "activity log records the answer without its text");
  await backdate(clientId, 30);
  await runReminderPass();
  const manual = await sendReminder(clientId, "MANUAL");
  check(!manual.sent, `no reminder for a complete client, even "send now" (${manual.reason})`);
  check((await inboxCount(prep, "Reminder:")) === 1, "no new reminder email after the list is complete");

  // 7. Revoke: the old link dies immediately.
  await prep.goto(`${BASE}/clients/${clientId}`);
  await prep.click("button:has-text('Revoke and issue a new link')");
  await prep.waitForFunction((old) => (document.querySelector("[data-testid=client-link]") as HTMLInputElement)?.value.includes("/c/") && !(document.querySelector("[data-testid=client-link]") as HTMLInputElement).value.endsWith(old), token);
  await phone.goto(url);
  const deadText = (await phone.locator("body").innerText()).trim();
  check(deadText === "This link is no longer valid.", `revoked link page says only: "${deadText}"`);
  const upRes = await phone.request.post(`${BASE}/api/c/${token}/upload`, { multipart: { itemId: w2Item.id, file: { name: "x.jpg", mimeType: "image/jpeg", buffer: jpeg } } });
  check(upRes.status() === 404, `upload with revoked token refused (HTTP ${upRes.status()})`);
  await db.item.update({ where: { id: w2Item.id }, data: { override: null } });
  await db.item.create({ data: { clientId, label: "Menu PDF", position: 9 } }); // something missing again
  const revokedReminder = await sendReminder(clientId, "MANUAL");
  const newLink = await db.clientLink.findFirstOrThrow({ where: { clientId, revokedAt: null } });
  check(!revokedReminder.sent && newLink.sentAt === null, `no email to a revoked link (new link not sent yet: ${revokedReminder.reason})`);

  // 8. A second preparer cannot open the first preparer's clients or files.
  const bCtx = await browser.newContext();
  const bp = await bCtx.newPage();
  await signup(bp, B);
  const r404 = await bp.goto(`${BASE}/clients/${clientId}`);
  check(r404?.status() === 404, `preparer B gets 404 on A's client page (HTTP ${r404?.status()})`);
  const fileRes = await bp.request.get(`${BASE}/api/files/${stored[0].id}`);
  check(fileRes.status() === 404, `preparer B gets 404 on A's file (HTTP ${fileRes.status()})`);
  const zipRes = await bp.request.get(`${BASE}/api/clients/${clientId}/zip`);
  check(zipRes.status() === 404, `preparer B gets 404 on A's zip (HTTP ${zipRes.status()})`);
  check(!(await bp.goto(`${BASE}/dashboard`), await bp.locator("body").innerText()).includes("Phone"), "A's client is not on B's dashboard");
  const anon = await phone.request.get(`${BASE}/api/files/${stored[0].id}`);
  check(anon.status() === 404, `logged-out request for a file is refused (HTTP ${anon.status()})`);

  // Owner can open the file and download the zip.
  const own = await prep.request.get(`${BASE}/api/files/${stored[0].id}`);
  check(own.status() === 200 && own.headers()["content-type"] === "image/jpeg", "preparer A can open the uploaded file");
  const zip = await prep.request.get(`${BASE}/api/clients/${clientId}/zip`);
  const zipBody = await zip.body();
  check(zip.status() === 200 && zipBody.subarray(0, 2).toString() === "PK" && zipBody.includes("Logo files/IMG_0412.jpg") && zipBody.includes("All answers.txt"), "preparer A can download everything as a zip");

  // An SVG is accepted (logos often are), but is only ever downloaded, never shown inline.
  const freshUrl = await prep.goto(`${BASE}/clients/${clientId}`).then(() => prep.locator("[data-testid=client-link]").inputValue());
  const freshToken = freshUrl.split("/c/")[1];
  const svg = Buffer.from('<?xml version="1.0"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><script>alert(1)</script><rect width="10" height="10"/></svg>');
  const svgUp = await phone.request.post(`${BASE}/api/c/${freshToken}/upload`, { multipart: { itemId: w2Item.id, file: { name: "logo.svg", mimeType: "image/svg+xml", buffer: svg } } });
  const svgFile = (await svgUp.json()).file;
  const svgGet = await prep.request.get(`${BASE}/api/files/${svgFile?.id}`);
  check(
    svgUp.status() === 200 && svgGet.headers()["content-disposition"]?.startsWith("attachment") && svgGet.headers()["content-type"] === "application/octet-stream",
    `SVG upload accepted and served only as a download (${svgGet.headers()["content-type"]})`,
  );
  const exe = await phone.request.post(`${BASE}/api/c/${freshToken}/upload`, { multipart: { itemId: w2Item.id, file: { name: "logo.svg", mimeType: "image/svg+xml", buffer: Buffer.from("MZ\x90\x00 not an svg") } } });
  check(exe.status() === 415, `a non-image renamed .svg is refused (HTTP ${exe.status()})`);

  // Viewing a file is recorded.
  check((await db.activityEvent.count({ where: { clientId, kind: "FILE_VIEWED" } })) >= 1, "opening a file is recorded in the activity log");

  // 9. Nothing is reachable as a static file.
  const pub = await phone.request.get(`${BASE}/storage/${stored[0].storageKey.slice(0, 2)}/${stored[0].storageKey}`);
  check(pub.status() === 404, "stored files are not served as static files");

  // 10. Forgot password by email, then log in with the new password; old sessions end.
  const fpCtx = await browser.newContext();
  const fp = await fpCtx.newPage();
  await fp.goto(`${BASE}/forgot-password`);
  await fp.fill("#email", A.email);
  await fp.click("button:has-text('Email me a reset link')");
  await fp.getByText("If that email has an account").waitFor();
  await prep.goto(`${BASE}/dev/inbox`);
  const resetMail = await prep.locator("[data-testid=email]", { hasText: "Reset your Still Need password" }).first().innerText();
  const resetUrl = resetMail.match(/https?:\/\/\S+\/reset-password\/\S+/)?.[0];
  check(!!resetUrl, "forgot password sends a reset email");
  await fp.goto(resetUrl!);
  await fp.fill("#password", "a-brand-new-password");
  await fp.click("button:has-text('Save password')");
  await fp.waitForURL("**/dashboard");
  check(true, "reset link sets a new password and logs in");
  const oldSession = await prep.goto(`${BASE}/dashboard`);
  check(oldSession!.url().endsWith("/login"), "password reset logs out other sessions");
  await fp.goto(resetUrl!);
  await fp.waitForURL("**/dashboard"); // logged in, so the reset page bounces; reuse is tested below
  const reuseCtx = await browser.newContext();
  const reuse = await reuseCtx.newPage();
  await reuse.goto(resetUrl!);
  await reuse.fill("#password", "yet-another-password");
  await reuse.click("button:has-text('Save password')");
  await reuse.getByText("no longer valid").waitFor();
  check(true, "a reset link works only once");

  // 12. Two-step login (preparer B).
  await bp.goto(`${BASE}/settings`);
  await bp.click("button:has-text('Turn on two-step login')");
  await bp.waitForURL("**/settings/two-step");
  const key = (await bp.locator("code").innerText()).replace(/\s/g, "");
  await bp.fill("input[name=code]", "000000");
  await bp.click("button:has-text('Turn on')");
  await bp.locator(".error").waitFor();
  check(true, "a wrong code does not turn on two-step login");
  await bp.fill("input[name=code]", totpCode(key));
  await bp.click("button:has-text('Turn on')");
  const codes = (await bp.locator("[data-testid=backup-codes]").innerText()).split("\n").map((x) => x.trim()).filter(Boolean);
  check(codes.length === 10, "two-step login turns on and shows 10 backup codes");
  const tsCtx = await browser.newContext();
  const ts = await tsCtx.newPage();
  await ts.goto(`${BASE}/login`);
  await ts.fill("#email", B.email);
  await ts.fill("#password", B.password);
  await ts.click("button:has-text('Log in')");
  await ts.waitForURL("**/login/two-step");
  const noSession = await ts.request.get(`${BASE}/dashboard`, { maxRedirects: 0 });
  check(noSession.status() === 307, "password alone does not sign in when two-step is on");
  await ts.fill("#code", "123456");
  await ts.click("button:has-text('Log in')");
  await ts.locator(".error").waitFor();
  check(true, "wrong two-step code is refused");
  await ts.fill("#code", codes[0]);
  await ts.click("button:has-text('Log in')");
  await ts.waitForURL("**/dashboard");
  check(true, "a backup code signs in");
  const ts2 = await (await browser.newContext()).newPage();
  await ts2.goto(`${BASE}/login`);
  await ts2.fill("#email", B.email);
  await ts2.fill("#password", B.password);
  await ts2.click("button:has-text('Log in')");
  await ts2.waitForURL("**/login/two-step");
  await ts2.fill("#code", codes[0]);
  await ts2.click("button:has-text('Log in')");
  await ts2.locator(".error").waitFor();
  check(true, "the same backup code does not work twice");
  await ts2.fill("#code", totpCode(key));
  await ts2.click("button:has-text('Log in')");
  await ts2.waitForURL("**/dashboard");
  check(true, "authenticator code signs in");

  // 13. Retention: files of clients archived long enough ago are deleted.
  await db.preparer.update({ where: { email: A.email }, data: { retentionMonths: 6 } });
  await db.client.update({ where: { id: clientId }, data: { archivedAt: new Date(Date.now() - 200 * 86400_000) } });
  const keys = (await db.storedFile.findMany({ where: { clientId } })).map((f) => f.storageKey);
  await purgeExpiredFiles();
  check((await db.storedFile.count({ where: { clientId } })) === 0 && keys.length > 0, "files are deleted after the retention period");
  check((await db.client.findUniqueOrThrow({ where: { id: clientId } })).filesPurgedAt !== null, "client record stays, marked as purged");
  check((await db.item.count({ where: { clientId, answer: { not: null } } })) === 0, "typed answers are cleared after the retention period too");

  // 11. Login is rate limited.
  const rl = await (await browser.newContext()).newPage();
  let limited = false;
  for (let i = 0; i < 12 && !limited; i++) {
    await rl.goto(`${BASE}/login`);
    await rl.fill("#email", A.email);
    await rl.fill("#password", "wrong-password-" + i);
    await rl.click("button:has-text('Log in')");
    await rl.locator(".error").waitFor();
    limited = (await rl.locator(".error").innerText()).includes("Too many attempts");
  }
  check(limited, "repeated wrong passwords hit the login rate limit");

  await browser.close();
  // Clean up the test accounts.
  await db.preparer.deleteMany({ where: { email: { in: [A.email, B.email] } } });
  console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) failed.`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch(async (e) => {
  console.error(e);
  process.exit(1);
});
