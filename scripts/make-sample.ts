/** Remakes public/sample-proposal.pdf, the sample on the homepage. Run: npx tsx scripts/make-sample.ts */
import { writeFileSync } from "node:fs";
import { sample } from "../prisma/seed";
import { renderProposal } from "../src/lib/pdf";

renderProposal(
  sample,
  { company: "Your Company Painting", phone: "(213) 555-0148", city: "Los Angeles, CA", license: "000000", logo: null },
  { preview: false, photos: [], footer: "Sample. The company, customer, license number and prices on this page are made up to show the format." },
).then((pdf) => writeFileSync("public/sample-proposal.pdf", pdf));
