export type ChecklistEntry = { label: string; kind: "FILE" | "TEXT"; hint?: string };

/** What a web designer usually has to chase a client for. FILE items take uploads; TEXT items take a typed answer. */
export const DEFAULT_ITEMS: ChecklistEntry[] = [
  { label: "Logo files", kind: "FILE" },
  { label: "Brand colors and fonts", kind: "TEXT", hint: "For example: dark green and cream, and we use Georgia on our menus. Color codes help if you have them." },
  { label: "About us text", kind: "TEXT", hint: "A few sentences on who you are, how you started and what makes you different. Rough is fine." },
  { label: "Services or products, with prices", kind: "TEXT", hint: "One per line, with a price or a \"from\" price." },
  { label: "Photos of your business, team or products", kind: "FILE" },
  { label: "Headshot for the About page", kind: "FILE" },
  { label: "Customer reviews or testimonials", kind: "TEXT", hint: "Paste a few reviews, with the customer's first name." },
  { label: "Contact details and opening hours", kind: "TEXT", hint: "Address, phone, email and opening hours, exactly as they should appear." },
  { label: "Social media links", kind: "TEXT", hint: "Paste the full links to your Instagram, Facebook and so on." },
  { label: "Websites you like the look of", kind: "TEXT", hint: "Paste a few links, and say what you like about each one." },
  { label: "Frequently asked questions", kind: "TEXT", hint: "The questions customers ask you most, with your answers." },
  { label: "Brochures, menus or price lists you already have", kind: "FILE" },
];
export const DEFAULT_CHECKLIST = DEFAULT_ITEMS.map((i) => i.label);
export const kindOf = (label: string): "FILE" | "TEXT" => DEFAULT_ITEMS.find((i) => i.label === label)?.kind ?? "FILE";
export const hintFor = (label: string) => DEFAULT_ITEMS.find((i) => i.label === label)?.hint;
/** Ticked by default when importing many clients at once. */
export const STARTER_ITEMS = ["Logo files", "About us text", "Services or products, with prices", "Photos of your business, team or products", "Contact details and opening hours"];

export const OVERDUE_AFTER_DAYS = 14;
export const MAX_ANSWER_CHARS = 20_000;
export const MAX_AUTO_REMINDERS = 6;

/** The ticked starter items plus any typed extras, ready for items.create. */
export function itemsFromForm(form: FormData) {
  const picked = form.getAll("items").map(String).filter((l) => DEFAULT_CHECKLIST.includes(l));
  const extraKind = form.get("extraKind") === "TEXT" ? "TEXT" : "FILE";
  const extra = String(form.get("extra") ?? "")
    .split("\n")
    .map((s) => s.trim().slice(0, 100))
    .filter(Boolean);
  return [
    ...picked.map((label) => ({ label, kind: kindOf(label) })),
    ...extra.map((label) => ({ label, kind: extraKind as "FILE" | "TEXT" })),
  ].map((i, position) => ({ ...i, position }));
}

/** Parse an optional yyyy-mm-dd date from a form. Undefined means "bad input". */
export function parseDueDate(v: FormDataEntryValue | null): Date | null | undefined {
  const s = String(v ?? "").trim();
  if (!s) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return undefined;
  const d = new Date(`${s}T12:00:00Z`);
  return Number.isNaN(d.getTime()) || d.getUTCFullYear() < 2000 || d.getUTCFullYear() > 2100 ? undefined : d;
}

/** "Mar 4, 2027" for a stored due date (kept at noon UTC so it never slips a day). */
export function formatDue(d: Date) {
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
}

/** Whole days from today until a due date; negative once it has passed. */
export function daysUntil(d: Date, now = new Date()) {
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const due = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  return Math.round((due - today) / 86400_000);
}
