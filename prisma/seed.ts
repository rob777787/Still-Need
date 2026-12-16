/* eslint-disable no-console */
try {
  process.loadEnvFile();
} catch {}

import { hash } from "@node-rs/argon2";
import { PrismaClient } from "@prisma/client";
import { encrypt, randomToken, sha256 } from "../src/lib/crypto";
import { newStorageKey, storage } from "../src/lib/storage";

const db = new PrismaClient();

export const DEMO_EMAIL = "demo@stillneed.local";
export const DEMO_PASSWORD = "stillneed-demo";

/** A tiny valid one-page PDF so the seeded "received" files open. */
function samplePdf(title: string): Buffer {
  const text = `BT /F1 18 Tf 72 720 Td (${title}) Tj 0 -28 Td /F1 11 Tf (Sample file created by the Still Need seed script. Not a real file.) Tj ET`;
  const objs = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
    `<< /Length ${text.length} >>\nstream\n${text}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  let out = "%PDF-1.4\n";
  const offsets: number[] = [];
  objs.forEach((o, i) => {
    offsets.push(out.length);
    out += `${i + 1} 0 obj\n${o}\nendobj\n`;
  });
  const xref = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + offsets.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("");
  out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(out, "latin1");
}

async function addFile(preparerId: string, clientId: string, itemId: string, name: string, title: string, at: Date) {
  const key = newStorageKey();
  const data = samplePdf(title);
  await storage().put(key, data, "application/pdf");
  await db.storedFile.create({
    data: { itemId, clientId, preparerId, storageKey: key, originalName: name, mimeType: "application/pdf", sizeBytes: data.length, createdAt: at },
  });
}

async function main() {
  const existing = await db.preparer.findUnique({ where: { email: DEMO_EMAIL } });
  if (existing) {
    if (process.argv.includes("--if-empty")) {
      console.log("Seed data already present. Skipping.");
      return;
    }
    await db.preparer.delete({ where: { id: existing.id } }); // cascades to clients, links, files rows
  }
  const day = 86400_000;
  const now = Date.now();
  const year = new Date().getFullYear();

  const p = await db.preparer.create({
    data: { email: DEMO_EMAIL, name: "Sam Okafor, Northside Studio", passwordHash: await hash(DEMO_PASSWORD), trialEndsAt: new Date(Date.now() + 14 * 86400_000), emailVerifiedAt: new Date() },
  });

  // Client 1: live link, logo received, About text answered, two things still missing.
  const rosa = await db.client.create({
    data: {
      preparerId: p.id, firstName: "Rosa", lastName: "Martinez", email: "rosa@example.com", mobile: "(555) 010-2244", taxYear: year,
      project: "Rosa's Bakery website", dueDate: new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), new Date().getUTCDate() + 12, 12)),
      items: {
        create: [
          { label: "Logo files", kind: "FILE", position: 0 },
          {
            label: "About us text", kind: "TEXT", position: 1, answeredAt: new Date(now - 6 * 3600_000),
            answer: "We opened on Main Street in 2009 with one oven and my grandmother's recipes. Everything is still baked by hand every morning, and our sourdough starter is older than the shop.",
          },
          { label: "Photos of your business, team or products", kind: "FILE", position: 2 },
          { label: "Contact details and opening hours", kind: "TEXT", position: 3 },
        ],
      },
    },
    include: { items: true },
  });
  const token = randomToken(32);
  await db.clientLink.create({
    data: { clientId: rosa.id, tokenHash: sha256(token), tokenEnc: encrypt(token), sentAt: new Date(now - 1 * day), createdAt: new Date(now - 1 * day) },
  });
  const logo = rosa.items.find((i) => i.label === "Logo files")!;
  await addFile(p.id, rosa.id, logo.id, "rosas-bakery-logo.pdf", "Logo (sample) - Rosa's Bakery", new Date(now - 20 * 3600_000));

  // Client 2: complete.
  const james = await db.client.create({
    data: {
      preparerId: p.id, firstName: "James", lastName: "Carter", email: "james@example.com", taxYear: year, project: "Carter Plumbing site",
      items: {
        create: [
          { label: "Logo files", kind: "FILE", position: 0 },
          { label: "Services or products, with prices", kind: "TEXT", position: 1, answeredAt: new Date(now - 5 * day), answer: "Leak repair - from $95\nWater heater install - from $1,200\nDrain cleaning - $140\n24/7 emergency call-out - $180" },
          { label: "Headshot for the About page", kind: "FILE", position: 2, override: "IN_PERSON" },
          { label: "Customer reviews or testimonials", kind: "TEXT", position: 3, override: "NOT_NEEDED" },
        ],
      },
    },
    include: { items: true },
  });
  const jt = randomToken(32);
  const jlink = await db.clientLink.create({
    data: { clientId: james.id, tokenHash: sha256(jt), tokenEnc: encrypt(jt), sentAt: new Date(now - 9 * day), createdAt: new Date(now - 9 * day) },
  });
  await db.reminder.create({
    data: { clientId: james.id, linkId: jlink.id, sequence: 1, kind: "AUTO", status: "SENT", createdAt: new Date(now - 6 * day), sentAt: new Date(now - 6 * day) },
  });
  const jlogo = james.items.find((i) => i.label === "Logo files")!;
  await addFile(p.id, james.id, jlogo.id, "carter-logo-color.pdf", "Logo (sample) - Carter Plumbing, color", new Date(now - 8 * day));
  await addFile(p.id, james.id, jlogo.id, "carter-logo-white.pdf", "Logo (sample) - Carter Plumbing, white", new Date(now - 8 * day));

  const appUrl = (process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
  console.log("\nSeeded Still Need demo data.");
  console.log(`  Designer login:  ${DEMO_EMAIL} / ${DEMO_PASSWORD}`);
  console.log(`  Rosa's link:     ${appUrl}/c/${token}`);
  console.log("  (Both clients are on the dashboard; the link is also shown on Rosa's page.)\n");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
