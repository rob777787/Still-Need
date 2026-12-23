import { z } from "zod";

/** Everything on a one-page proposal. Money is whole cents. Safe to import in the browser. */
const line = (max: number) => z.string().trim().max(max);
const cents = z.number().int().min(0).max(100_000_000);

export const proposalSchema = z.object({
  title: line(80),
  customerName: line(80),
  address: line(160),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  goodThrough: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  items: z.array(z.object({ name: line(80), detail: line(220), cents })).max(14),
  time: z.array(line(120)).max(6),
  excluded: z.array(line(120)).max(8),
  payments: z.array(z.object({ name: line(60), when: line(120), cents })).max(5),
  showPhotos: z.boolean(),
});
export type Proposal = z.infer<typeof proposalSchema>;

export const LA = "America/Los_Angeles";
/** YYYY-MM-DD in Los Angeles, some days from now. */
export function laDay(plusDays = 0, now = new Date()): string {
  return new Date(now.getTime() + plusDays * 86400_000).toLocaleDateString("en-CA", { timeZone: LA });
}
export function longDay(ymd: string): string {
  return new Date(`${ymd}T12:00:00Z`).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
}

export function money(c: number): string {
  return (c / 100).toLocaleString("en-US", { style: "currency", currency: "USD", minimumFractionDigits: c % 100 ? 2 : 0, maximumFractionDigits: 2 });
}
/** "$1,950" or "1950.50" to cents. Null when it isn't a price. */
export function toCents(s: string): number | null {
  const t = s.replace(/[$,\s]/g, "");
  if (!/^\d{1,7}(\.\d{1,2})?$/.test(t)) return null;
  return Math.round(Number(t) * 100);
}

export const totalOf = (p: Pick<Proposal, "items">) => p.items.reduce((n, i) => n + i.cents, 0);

/** California caps a home improvement deposit at 10% of the price or $1,000, whichever is less. */
export const maxDeposit = (total: number) => Math.min(100_000, Math.floor(total / 10));

/** The usual two payments: the largest whole-dollar deposit the state allows, and the rest at the end. */
export function usualPayments(total: number): Proposal["payments"] {
  const deposit = Math.floor(maxDeposit(total) / 100) * 100;
  return [
    { name: "Deposit", when: "When you sign the contract", cents: deposit },
    { name: "Final payment", when: "After the final walkthrough", cents: total - deposit },
  ];
}

/** Every number written in the contractor's notes, in cents. Reads 1,950 and $3.1k. */
export function numbersIn(notes: string): Set<number> {
  const out = new Set<number>();
  for (const m of notes.matchAll(/(\d[\d,]*(?:\.\d+)?)\s*(k\b)?/gi)) {
    const n = Number(m[1].replace(/,/g, ""));
    if (Number.isFinite(n)) out.add(Math.round(n * (m[2] ? 1000 : 1) * 100));
  }
  return out;
}

export type Checks = { stop: string[]; look: string[] };

/** `stop` blocks sending. `look` is worth a second look but can be right. */
export function checkProposal(p: Proposal, notes: string, license: string | null | undefined): Checks {
  const stop: string[] = [];
  const look: string[] = [];
  const total = totalOf(p);
  const known = numbersIn(notes);
  if (!p.title) stop.push("Add a title.");
  if (!p.customerName || !p.address) stop.push("Add the customer's name and address.");
  if (!p.items.length) stop.push("Add at least one line item.");
  p.items.forEach((i, n) => {
    const label = i.name || `Line ${n + 1}`;
    if (!i.name) stop.push(`Line ${n + 1} needs a name.`);
    if (!i.cents) stop.push(`${label} has no price.`);
    else if (!known.has(i.cents)) look.push(`${label}: ${money(i.cents)} isn't in the contractor's notes.`);
  });
  if (!p.time.some(Boolean)) stop.push("Say how long the job takes.");
  if (!p.excluded.some(Boolean)) stop.push("Say what is not included.");
  const paid = p.payments.reduce((n, x) => n + x.cents, 0);
  if (!p.payments.length) stop.push("Add when the customer pays.");
  else if (paid !== total) stop.push(`Payments add up to ${money(paid)}, but the total is ${money(total)}.`);
  if (p.payments.length && total && p.payments[0].cents > maxDeposit(total))
    stop.push(`The first payment is over California's deposit limit of ${money(maxDeposit(total))} for this price.`);
  if (p.goodThrough < p.date) stop.push("The price ends before the proposal date.");
  if (!license && total >= 100_000) stop.push("No CSLB license number on file. Jobs of $1,000 or more need one.");
  else if (!license) look.push("No CSLB license number on file.");
  if (p.items.length > 8) look.push("With this many lines the print gets smaller, or runs to a second page. Look at the PDF.");
  return { stop, look };
}

export function blankProposal(job: { customerName: string; address: string }): Proposal {
  return {
    title: "", customerName: job.customerName, address: job.address, date: laDay(), goodThrough: laDay(30),
    items: [{ name: "", detail: "", cents: 0 }], time: [""], excluded: [""], payments: [], showPhotos: false,
  };
}

/** We never want these. Matches a written Social Security number. */
export const hasSsn = (s: string) => /\b\d{3}[- ]\d{2}[- ]\d{4}\b/.test(s);
