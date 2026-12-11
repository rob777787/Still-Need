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
