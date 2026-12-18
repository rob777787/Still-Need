import type { Client, Preparer } from "@prisma/client";
import { db } from "./db";
import { activeLink, issueLink, linkUrl, tokenOf } from "./links";
import { sendEmail } from "./email";
import { logActivity } from "./activity";

/* ---------------- CSV ---------------- */

/** RFC 4180-ish CSV: quoted fields, doubled quotes, commas, tabs or semicolons, CRLF or LF. */
export function parseCsv(text: string): string[][] {
  const src = text.replace(/^﻿/, "");
  const firstLine = src.split(/\r?\n/, 1)[0] ?? "";
  const counts = { ",": 0, "\t": 0, ";": 0 } as Record<string, number>;
  for (const ch of firstLine) if (ch in counts) counts[ch]++;
  const sep = Object.entries(counts).sort((a, b) => b[1] - a[1])[0][1] > 0 ? Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0] : ",";
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c === '"') {
        if (src[i + 1] === '"') { field += '"'; i++; } else quoted = false;
      } else field += c;
    } else if (c === '"' && field === "") quoted = true;
    else if (c === sep) { row.push(field); field = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && src[i + 1] === "\n") i++;
      row.push(field); field = "";
      if (row.some((f) => f.trim() !== "")) rows.push(row);
      row = [];
    } else field += c;
  }
  row.push(field);
  if (row.some((f) => f.trim() !== "")) rows.push(row);
  return rows;
}

type Col = "first" | "last" | "full" | "email" | "mobile";
const HEADERS: Record<Col, RegExp> = {
  first: /^(first|first ?name|given ?name|fname)$/,
  last: /^(last|last ?name|surname|family ?name|lname)$/,
  full: /^(name|full ?name|client|client ?name|taxpayer|taxpayer ?name)$/,
  email: /^(e-?mail|e-?mail ?address|email ?1|primary ?email)$/,
  mobile: /^(mobile|cell|cell ?phone|mobile ?phone|phone|phone ?number|mobile ?number|telephone)$/,
};

export type ImportRow = { line: number; firstName: string; lastName: string; email: string; mobile: string };
export type ImportProblem = { line: number; text: string; reason: string };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE = /^[+()\d\s.-]{7,25}$/;

/** Turn spreadsheet rows into clients. A header row is required so columns are never guessed wrong. */
export function rowsToClients(rows: string[][]): { ok: ImportRow[]; problems: ImportProblem[]; error?: string } {
  if (rows.length === 0) return { ok: [], problems: [], error: "That file is empty." };
  const head = rows[0].map((h) => h.trim().toLowerCase().replace(/[_]+/g, " ").replace(/\s+/g, " "));
  const idx: Partial<Record<Col, number>> = {};
  head.forEach((h, i) => {
    for (const [col, re] of Object.entries(HEADERS) as [Col, RegExp][]) if (idx[col] === undefined && re.test(h)) idx[col] = i;
  });
  const hasName = (idx.first !== undefined && idx.last !== undefined) || idx.full !== undefined;
  if (!hasName) return { ok: [], problems: [], error: "The first row needs column names: First name and Last name (or Name), plus Email and/or Mobile." };
  if (idx.email === undefined && idx.mobile === undefined) return { ok: [], problems: [], error: "Add an Email or a Mobile column so clients can get their link." };

  const ok: ImportRow[] = [];
  const problems: ImportProblem[] = [];
  const get = (r: string[], c: Col) => (idx[c] === undefined ? "" : (r[idx[c]!] ?? "").trim());
  rows.slice(1).forEach((r, n) => {
    const line = n + 2;
    let first = get(r, "first");
    let last = get(r, "last");
    if ((!first || !last) && idx.full !== undefined) {
      const full = get(r, "full");
      if (full.includes(",")) { const [l, f] = full.split(",", 2); last = l.trim(); first = f.trim(); }
      else { const parts = full.split(/\s+/); first = parts.slice(0, -1).join(" ") || parts[0]; last = parts.length > 1 ? parts.at(-1)! : ""; }
    }
    const email = get(r, "email").toLowerCase();
    const mobile = get(r, "mobile");
    const text = r.filter(Boolean).join(", ").slice(0, 120);
    if (!first || !last) return problems.push({ line, text, reason: "Missing a first or last name" });
    if (first.length > 80 || last.length > 80) return problems.push({ line, text, reason: "Name is too long" });
    if (email && (!EMAIL.test(email) || email.length > 254)) return problems.push({ line, text, reason: "Email doesn't look right" });
    if (mobile && !PHONE.test(mobile)) return problems.push({ line, text, reason: "Mobile number doesn't look right" });
    if (!email && !mobile) return problems.push({ line, text, reason: "No email or mobile" });
    ok.push({ line, firstName: first, lastName: last, email, mobile });
  });
  return { ok, problems };
}

/** Same person in the same tax year: matching email, or matching name when there's no email. */
export function sameClientKey(c: { firstName: string; lastName: string; email: string | null }) {
  return c.email ? `e:${c.email.toLowerCase()}` : `n:${c.firstName.toLowerCase()}|${c.lastName.toLowerCase()}`;
}

/* ---------------- link email ---------------- */

/** Email a client their link, creating one if needed. Shared by the single and bulk send. */
export async function emailClientLink(p: Pick<Preparer, "id" | "name">, client: Client): Promise<{ ok: true } | { ok: false; reason: string }> {
  if (!client.email) return { ok: false, reason: "No email address" };
  if (client.archivedAt) return { ok: false, reason: "Archived" };
  let link = await activeLink(client.id);
  if (!link) {
    link = (await issueLink(client.id)).link;
    await logActivity({ preparerId: p.id, clientId: client.id, kind: "LINK_CREATED", actor: "preparer" });
  }
  const items = await db.item.findMany({ where: { clientId: client.id, override: null, files: { none: {} } }, orderBy: { position: "asc" } });
  if (items.length === 0) return { ok: false, reason: "Nothing missing" };
  try {
    await sendEmail({
      to: client.email,
      preparerId: p.id,
      subject: `${p.name}: documents needed for your ${client.taxYear} taxes`,
      text:
        `Hi ${client.firstName},\n\n` +
        `To get started on your ${client.taxYear} taxes, ${p.name} needs these documents:\n\n` +
        items.map((i) => `  - ${i.label}`).join("\n") +
        `\n\nOpen this private link on your phone and take a photo of each one. No account or password needed:\n` +
        `${linkUrl(tokenOf(link))}\n\nThe link is just for you, so please don't forward it.\n`,
    });
  } catch {
    return { ok: false, reason: "The email could not be sent" };
  }
  if (!link.sentAt) await db.clientLink.update({ where: { id: link.id }, data: { sentAt: new Date() } });
  await logActivity({ preparerId: p.id, clientId: client.id, kind: "LINK_EMAILED", actor: "preparer", detail: client.email });
  return { ok: true };
}

/** Clients in a year who have an email, still owe something, and have never been sent a link. */
export async function unsentClients(preparerId: string, taxYear: number) {
  return db.client.findMany({
    where: {
      preparerId,
      taxYear,
      archivedAt: null,
      email: { not: null },
      items: { some: { override: null, files: { none: {} } } },
      links: { none: { revokedAt: null, sentAt: { not: null } } },
    },
    orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
  });
}
