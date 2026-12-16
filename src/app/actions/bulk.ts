"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requirePreparer } from "@/lib/auth";
import { accessFor, INACTIVE_MESSAGE } from "@/lib/billing";
import { itemsFromForm } from "@/lib/checklist";
import { emailClientLink, parseCsv, rowsToClients, sameClientKey, unsentClients, type ImportProblem } from "@/lib/bulk";

const MAX_BYTES = 1024 * 1024;
const MAX_ROWS = 2000;

export type ImportState =
  | { error?: string; added?: number; skipped?: ImportProblem[]; duplicates?: number }
  | undefined;

/** Create many clients from a CSV file or pasted spreadsheet rows, each with the same starting list. */
export async function importClientsAction(_: ImportState, form: FormData): Promise<ImportState> {
  const p = await requirePreparer();
  if (!accessFor(p).active) return { error: INACTIVE_MESSAGE };

  let text = String(form.get("pasted") ?? "");
  const file = form.get("file");
  if (file instanceof File && file.size > 0) {
    if (file.size > MAX_BYTES) return { error: "That file is over 1 MB. Save only the name, email and mobile columns and try again." };
    const buf = Buffer.from(await file.arrayBuffer());
    if (buf.subarray(0, 4).toString("hex") === "504b0304") return { error: "That looks like an Excel file. In Excel, choose File, Save As, and pick CSV, then upload that." };
    text = buf.toString("utf8");
  }
  if (!text.trim()) return { error: "Choose a CSV file, or paste your rows into the box." };
  if (text.length > MAX_BYTES) return { error: "That's too much text at once. Try fewer rows." };

  const rows = parseCsv(text);
  if (rows.length - 1 > MAX_ROWS) return { error: `That's more than ${MAX_ROWS} clients. Split it into smaller files.` };
  const { ok, problems, error } = rowsToClients(rows);
  if (error) return { error };

  const items = itemsFromForm(form);
  if (items.length === 0) return { error: "Pick at least one thing for the starting list." };

  // Skip anyone already on your active list, and repeats inside the file.
  const existing = await db.client.findMany({ where: { preparerId: p.id, archivedAt: null }, select: { firstName: true, lastName: true, email: true } });
  const seen = new Set(existing.map(sameClientKey));
  let duplicates = 0;
  const fresh = ok.filter((r) => {
    const key = sameClientKey({ firstName: r.firstName, lastName: r.lastName, email: r.email || null });
    if (seen.has(key)) { duplicates++; return false; }
    seen.add(key);
    return true;
  });

  // One transaction per batch keeps a bad row from leaving half an import behind.
  for (let i = 0; i < fresh.length; i += 200) {
    const batch = fresh.slice(i, i + 200);
    await db.$transaction(
      batch.map((r) =>
        db.client.create({
          data: {
            preparerId: p.id,
            firstName: r.firstName,
            lastName: r.lastName,
            email: r.email || null,
            mobile: r.mobile || null,
            project: r.project || null,
            taxYear: new Date().getFullYear(),
            items: { create: items },
          },
        }),
      ),
    );
  }
  revalidatePath("/dashboard");
  return { added: fresh.length, skipped: problems, duplicates };
}

export type BulkState = { error?: string; notice?: string; failed?: string[] } | undefined;

/** Email a link to every active client who has an email and hasn't been sent one. */
export async function sendAllLinksAction(_: BulkState, _form: FormData): Promise<BulkState> {
  const p = await requirePreparer();
  if (!accessFor(p).active) return { error: INACTIVE_MESSAGE };
  if (!p.emailVerifiedAt) return { error: "Confirm your email address first (check your inbox), then try again." };
  const clients = await unsentClients(p.id);
  let sent = 0;
  const failed: string[] = [];
  for (const c of clients) {
    const r = await emailClientLink(p, c);
    if (r.ok) sent++;
    else failed.push(`${c.firstName} ${c.lastName}: ${r.reason}`);
  }
  revalidatePath("/dashboard");
  if (clients.length === 0) return { notice: "Everyone with an email already has their link." };
  return { notice: `Emailed ${sent} ${sent === 1 ? "client" : "clients"} their link.`, failed };
}
