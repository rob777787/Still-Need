/**
 * Checks spreadsheet import, "email everyone their link", and copying clients into a new tax year.
 *   npm run test:bulk   (against a running app, like test:e2e)
 */
try {
  process.loadEnvFile();
} catch {}

import { chromium } from "playwright";
import { db } from "../src/lib/db";
import { parseCsv, rowsToClients } from "../src/lib/bulk";
import { defaultTaxYear } from "../src/lib/checklist";

const BASE = process.env.APP_URL ?? "http://localhost:3000";
const stamp = Date.now();
let failures = 0;
const check = (ok: boolean, what: string) => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}`);
  if (!ok) failures++;
};

async function main() {
  // Parsing on its own.
  const parsed = rowsToClients(parseCsv('﻿Name,E-mail,Cell\r\n"Lopez, Maria",maria@example.com,\r\nJames Carter,,555-010-7781\r\nNo Contact,,\r\n'));
  check(parsed.ok.length === 2 && parsed.ok[0].firstName === "Maria" && parsed.ok[0].lastName === "Lopez", "parses quoted 'Last, First' names and a byte-order mark");
  check(parsed.ok[1].firstName === "James" && parsed.ok[1].mobile === "555-010-7781", "splits 'First Last' and reads a Cell column");
  check(parsed.problems.length === 1 && parsed.problems[0].line === 4, "flags a row with no email or mobile, with its row number");
  check(!!rowsToClients(parseCsv("foo,bar\n1,2\n")).error, "refuses a file without recognizable column names");
  check(rowsToClients(parseCsv("First name\tLast name\tEmail\nAna\tRuiz\tana@example.com\n")).ok.length === 1, "reads tab-separated rows pasted from a spreadsheet");

  const browser = await chromium.launch({ channel: process.env.PW_CHANNEL ?? "chrome" });
  const page = await (await browser.newContext()).newPage();
  const email = `bulk-${stamp}@example.com`;
  await page.goto(`${BASE}/signup`);
  await page.fill("#name", "Bulk Preparer");
  await page.fill("#email", email);
  await page.fill("#password", "a-long-enough-password");
  await page.click("button:has-text('Sign up')");
  await page.waitForURL("**/dashboard");
  const p = await db.preparer.findUniqueOrThrow({ where: { email } });
  await db.preparer.update({ where: { id: p.id }, data: { emailVerifiedAt: new Date() } });

  // Import through the page.
  const year = defaultTaxYear();
  const csv = [
    "First name,Last name,Email,Mobile",
    `Ana,Ruiz,ana-${stamp}@example.com,`,
    `Ben,Okafor,ben-${stamp}@example.com,(555) 010-1000`,
    "Cy,Text,,555 010 2000",
    "Bad,Email,not-an-email,",
    `Ana,Ruiz,ana-${stamp}@example.com,`,
  ].join("\n");
  await page.goto(`${BASE}/clients/import`);
  await page.setInputFiles("#file", { name: "clients.csv", mimeType: "text/csv", buffer: Buffer.from(csv) });
  await page.click("button:has-text('Import clients')");
  await page.locator("[data-testid=import-result]").waitFor();
  const result = await page.locator("[data-testid=import-result]").innerText();
  check(result.includes("Added 3 clients"), "import adds the 3 good rows");
  check(result.includes("Email doesn't look right"), "import lists the bad row and why");
  check(result.includes("1 was already"), "import skips a repeated client");
  const imported = await db.client.findMany({ where: { preparerId: p.id }, include: { items: true } });
  check(imported.length === 3 && imported.every((c) => c.items.length === 5 && c.taxYear === year), "each imported client gets the starting list and tax year");

  // Importing the same file again adds nobody.
  await page.goto(`${BASE}/clients/import`);
  await page.setInputFiles("#file", { name: "clients.csv", mimeType: "text/csv", buffer: Buffer.from(csv) });
  await page.click("button:has-text('Import clients')");
  await page.locator("[data-testid=import-result]").waitFor();
  check((await page.locator("[data-testid=import-result]").innerText()).includes("No new clients added"), "importing the same file twice doesn't double anyone");

  // Excel files get a clear message.
  await page.goto(`${BASE}/clients/import`);
  await page.setInputFiles("#file", { name: "clients.xlsx", mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", buffer: Buffer.from("504b030414000000", "hex") });
  await page.click("button:has-text('Import clients')");
  check((await page.locator(".error").innerText()).includes("Save As"), "an Excel file gets told to save as CSV");

  // Email everyone their link.
  await page.goto(`${BASE}/dashboard`);
  check(await page.getByText("2 clients haven't been sent a link yet").isVisible(), "dashboard offers to email the 2 clients with an email address");
  await page.click("button:has-text('Email all 2 their links')");
  await page.click("button:has-text('Yes, send them')");
  await page.locator("[data-testid=send-all-result]").waitFor();
  check((await page.locator("[data-testid=send-all-result]").innerText()).includes("Emailed 2 clients"), "bulk send emails both");
  const mails = await db.outboundEmail.findMany({ where: { preparerId: p.id, subject: { contains: "documents needed" } } });
  check(mails.length === 2 && mails.every((m) => /\/c\/[A-Za-z0-9_-]{40,}/.test(m.text)), "each email carries its own private link");
  const links = await db.clientLink.findMany({ where: { client: { preparerId: p.id }, revokedAt: null } });
  check(links.length === 2 && links.every((l) => l.sentAt), "links are created and marked sent, which starts reminders");
  await page.goto(`${BASE}/dashboard`);
  check(!(await page.getByText("haven't been sent a link").isVisible()), "after sending, nobody is left to send to");

  // Copy into a new tax year.
  await db.client.create({
    data: { preparerId: p.id, firstName: "Old", lastName: "Year", email: `old-${stamp}@example.com`, taxYear: year - 1, items: { create: [{ label: "W-2", position: 0 }, { label: "K-1", position: 1 }, { label: "1099-B", position: 2, override: "NOT_NEEDED" }] } },
  });
  await page.goto(`${BASE}/dashboard?year=${year - 1}`);
  await page.click(`button:has-text('Copy to ${year}')`);
  await page.getByText(`Copied 1 client into ${year}`).waitFor();
  const copy = await db.client.findFirst({ where: { preparerId: p.id, taxYear: year, firstName: "Old" }, include: { items: { orderBy: { position: "asc" } }, files: true, links: true } });
  check(!!copy && copy.items.map((i) => i.label).join() === "W-2,K-1", "copy keeps last year's list, minus items marked not needed");
  check(!!copy && copy.files.length === 0 && copy.links.length === 0, "copy starts with no files and no link");
  await page.goto(`${BASE}/dashboard?year=${year - 1}`);
  await page.click(`button:has-text('Copy to ${year}')`);
  await page.getByText("Copied 0 clients").waitFor();
  check((await db.client.count({ where: { preparerId: p.id, taxYear: year, firstName: "Old" } })) === 1, "copying twice doesn't double anyone");

  // Another preparer never sees these.
  const other = await (await browser.newContext()).newPage();
  await other.goto(`${BASE}/signup`);
  await other.fill("#name", "Other");
  await other.fill("#email", `other-${stamp}@example.com`);
  await other.fill("#password", "another-long-password");
  await other.click("button:has-text('Sign up')");
  await other.waitForURL("**/dashboard");
  check(!(await other.locator("body").innerText()).includes("Ruiz"), "imported clients stay private to their preparer");

  // Changing the password signs out the preparer's other devices but keeps this one signed in.
  const second = await (await browser.newContext()).newPage();
  await second.goto(`${BASE}/login`);
  await second.fill("#email", email);
  await second.fill("#password", "a-long-enough-password");
  await second.click("button:has-text('Log in')");
  await second.waitForURL("**/dashboard");
  await page.goto(`${BASE}/settings`);
  await page.fill("#cur", "a-long-enough-password");
  await page.fill("#new", "a-brand-new-long-password");
  await page.click("button:has-text('Change password')");
  await page.getByText("Any other devices were signed out").waitFor();
  await second.goto(`${BASE}/dashboard`);
  check(second.url().includes("/login"), "changing the password signs out other devices");
  await page.goto(`${BASE}/dashboard`);
  check(page.url().endsWith("/dashboard"), "the device that changed the password stays signed in");

  // The security page is public and printable.
  const sec = await (await browser.newContext()).newPage();
  await sec.goto(`${BASE}/security`);
  check(await sec.getByRole("heading", { name: "Security and data handling" }).isVisible(), "security page is public");

  // The public demo works without an account and never calls the server.
  const demo = await (await browser.newContext()).newPage();
  const posts: string[] = [];
  demo.on("request", (r) => { if (r.method() !== "GET") posts.push(r.url()); });
  await demo.goto(`${BASE}/demo`);
  for (const label of ["1099-INT", "1098 mortgage interest"]) {
    await demo.locator(`[data-testid=demo-citem][data-label='${label}'] [data-testid=demo-sample]`).click();
    await demo.locator(`[data-testid=demo-row][data-label='${label}'][data-state=received]`).waitFor();
  }
  await demo.locator("[data-testid=demo-citem][data-label='Photo ID'] input[capture]").setInputFiles({ name: "my-id.jpg", mimeType: "image/jpeg", buffer: Buffer.from("not really a photo") });
  await demo.locator("[data-testid=demo-done]").waitFor();
  check((await demo.locator("[data-testid=demo-status]").innerText()).includes("Complete") && (await demo.locator("[data-testid=demo-row][data-label='Photo ID']").innerText()).includes("my-id.jpg"), "demo: client sends documents and the preparer's folder completes");
  check(posts.length === 0, `demo: nothing is sent to the server (${posts.length} requests)`);

  await browser.close();
  console.log(failures ? `\n${failures} check(s) failed.` : "\nAll bulk checks passed.");
  process.exit(failures ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
