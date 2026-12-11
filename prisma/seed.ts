/* eslint-disable no-console */
try {
  process.loadEnvFile();
} catch {}

import { hash } from "@node-rs/argon2";
import { PrismaClient } from "@prisma/client";
import { encrypt, randomToken, sha256 } from "../src/lib/crypto";
import { newStorageKey, storage } from "../src/lib/storage";
import { defaultTaxYear } from "../src/lib/checklist";

const db = new PrismaClient();

export const DEMO_EMAIL = "demo@stillneed.local";
export const DEMO_PASSWORD = "stillneed-demo";

/** A tiny valid one-page PDF so the seeded "received" files open. */
function samplePdf(title: string): Buffer {
  const text = `BT /F1 18 Tf 72 720 Td (${title}) Tj 0 -28 Td /F1 11 Tf (Sample file created by the Still Need seed script. Not a real document.) Tj ET`;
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
  const year = defaultTaxYear();

  const p = await db.preparer.create({
    data: { email: DEMO_EMAIL, name: "Dana Reyes, EA", passwordHash: await hash(DEMO_PASSWORD), trialEndsAt: new Date(Date.now() + 14 * 86400_000), emailVerifiedAt: new Date() },
  });

  // Client 1: live link, W-2 received, two items still missing.
  const maria = await db.client.create({
    data: {
      preparerId: p.id, firstName: "Maria", lastName: "Lopez", email: "maria.lopez@example.com", mobile: "(555) 010-2244", taxYear: year,
      items: { create: [{ label: "W-2", position: 0 }, { label: "1099-INT", position: 1 }, { label: "Photo ID", position: 2 }] },
    },
    include: { items: true },
  });
  const token = randomToken(32);
  await db.clientLink.create({
    data: { clientId: maria.id, tokenHash: sha256(token), tokenEnc: encrypt(token), sentAt: new Date(now - 1 * day), createdAt: new Date(now - 1 * day) },
  });
  const w2 = maria.items.find((i) => i.label === "W-2")!;
  await addFile(p.id, maria.id, w2.id, "W2-Acme-Corp.pdf", "W-2 (sample) - Acme Corp", new Date(now - 20 * 3600_000));

  // Client 2: complete.
  const james = await db.client.create({
    data: {
      preparerId: p.id, firstName: "James", lastName: "Carter", email: "james.carter@example.com", taxYear: year,
      items: {
        create: [
          { label: "W-2", position: 0 },
          { label: "1099-DIV", position: 1 },
          { label: "Prior-year return", position: 2, override: "IN_PERSON" },
          { label: "1098 mortgage interest", position: 3, override: "NOT_NEEDED" },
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
  const jw2 = james.items.find((i) => i.label === "W-2")!;
  const jdiv = james.items.find((i) => i.label === "1099-DIV")!;
  await addFile(p.id, james.id, jw2.id, "IMG_W2_page1.pdf", "W-2 (sample) - Carter, employer 1", new Date(now - 8 * day));
  await addFile(p.id, james.id, jw2.id, "IMG_W2_page2.pdf", "W-2 (sample) - Carter, employer 2", new Date(now - 8 * day));
  await addFile(p.id, james.id, jdiv.id, "1099-DIV-Brokerage.pdf", "1099-DIV (sample)", new Date(now - 5 * day));

  const appUrl = (process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
  console.log("\nSeeded Still Need demo data.");
  console.log(`  Preparer login:  ${DEMO_EMAIL} / ${DEMO_PASSWORD}`);
  console.log(`  Maria's link:    ${appUrl}/c/${token}`);
  console.log("  (Both clients are on the dashboard; the link is also shown on Maria's page.)\n");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
