export const DEFAULT_CHECKLIST = [
  "W-2",
  "1099-INT",
  "1099-DIV",
  "1099-NEC",
  "1099-K",
  "1099-B",
  "1099-R",
  "SSA-1099",
  "1098 mortgage interest",
  "Property tax",
  "1095 health coverage",
  "Childcare statement",
  "Prior-year return",
  "Photo ID",
  "Estimated tax payments",
];

/** Nov and Dec chase the year that is ending; Jan through Oct chase last year. */
export function defaultTaxYear(now = new Date()): number {
  return now.getMonth() >= 10 ? now.getFullYear() : now.getFullYear() - 1;
}

export const OVERDUE_AFTER_DAYS = 14;
export const MAX_AUTO_REMINDERS = 6;

/** The next filing deadline a preparer is working toward: April 15, or October 15 for extensions. */
export function nextDeadline(now = new Date()): { label: string; days: number } {
  const y = now.getFullYear();
  const day = (m: number, d: number, yr: number) => new Date(yr, m, d, 23, 59, 59);
  const april = day(3, 15, y);
  const october = day(9, 15, y);
  const target = now <= april ? { d: april, label: "April 15" } : now <= october ? { d: october, label: "the October 15 extension deadline" } : { d: day(3, 15, y + 1), label: "April 15" };
  const days = Math.max(0, Math.ceil((target.d.getTime() - now.getTime()) / 86400_000) - 1);
  return { label: target.label, days };
}
