/**
 * Demo data: the owner's desk with one job waiting, and a contractor with one finished proposal.
 * `--if-empty` skips when there is already an account. Refuses to run in production.
 */
import { PrismaClient } from "@prisma/client";
import { hash } from "@node-rs/argon2";
import type { Proposal } from "../src/lib/proposal";

const db = new PrismaClient();

export const sample: Proposal = {
  title: "Exterior repaint proposal", customerName: "Sample Customer", address: "123 Example Street, Los Angeles", date: "2026-12-22", goodThrough: "2027-01-21",
  items: [
    { name: "Wash and prep", detail: "Pressure wash, scrape loose paint, sand, fill stucco cracks, mask windows and plants", cents: 195000 },
    { name: "Prime", detail: "Bare spots, patched stucco and exposed wood", cents: 62000 },
    { name: "Paint the walls", detail: "About 1,450 sq ft of stucco, two coats of exterior acrylic, one color", cents: 310000 },
    { name: "Paint the trim", detail: "Fascia, eaves and window trim, two coats of satin", cents: 148000 },
    { name: "Paint the doors", detail: "Front door and two-car garage door, two coats", cents: 54000 },
    { name: "Clean up", detail: "Haul away debris, walk the job with you, touch up what you point out", cents: 16000 },
  ],
  time: ["Five working days, 8 am to 4:30 pm", "Can start the week of January 11, 2027", "Rain moves the finish date day for day"],
  excluded: ["Replacing rotted wood or damaged stucco", "Fences, patio cover and window screens", "Lead or asbestos testing and removal", "A third coat, if you pick a much darker color"],
  payments: [
    { name: "Deposit", when: "When you sign the contract", cents: 78500 },
    { name: "Second payment", when: "After washing, prep and priming are done", cents: 250000 },
    { name: "Final payment", when: "After the walkthrough and touch-ups", cents: 456500 },
  ],
  showPhotos: false,
};

async function main() {
  if (process.env.NODE_ENV === "production") throw new Error("The seed makes demo logins. It does not run in production.");
  if (process.argv.includes("--if-empty") && (await db.preparer.count()) > 0) return;
  const passwordHash = await hash("stillneed-demo");
  const now = new Date();
  await db.preparer.deleteMany({ where: { email: { in: ["owner@stillneed.local", "demo@stillneed.local"] } } });
  await db.preparer.create({ data: { email: "owner@stillneed.local", name: "Demo Owner", company: "Still Need", passwordHash, emailVerifiedAt: now } });
  await db.preparer.create({
    data: {
      email: "demo@stillneed.local", name: "Demo Painter", company: "Your Company Painting", phone: "(213) 555-0148", city: "Los Angeles, CA", license: "000000", passwordHash, emailVerifiedAt: now,
      jobs: {
        create: [
          {
            customerName: sample.customerName, address: sample.address, status: "READY", draft: sample, sent: sample, sentAt: now,
            notes: "Repaint outside, stucco, 1450 sq ft. wash + prep 1950, prime 620, walls 2 coats 3100, trim 1480, doors 540, cleanup 160. 5 days, can start jan 11. not doing rotted wood or the fence",
          },
          { customerName: "Second Customer", address: "456 Example Avenue, Burbank", notes: "2 bedrooms and hallway. walls 1400, ceilings 450, baseboards 300. 3 days, can start any monday. not moving furniture" },
        ],
      },
    },
  });
  console.log("Seeded. Contractor: demo@stillneed.local. Owner: owner@stillneed.local. Password for both: stillneed-demo");
}

if (process.argv[1]?.endsWith("seed.ts")) main().finally(() => db.$disconnect());
