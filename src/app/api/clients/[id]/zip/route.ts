import archiver from "archiver";
import { PassThrough, Readable } from "node:stream";
import { currentPreparer } from "@/lib/auth";
import { db } from "@/lib/db";
import { storage } from "@/lib/storage";
import { logActivity } from "@/lib/activity";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function safe(s: string) {
  return s.replace(/[^\p{L}\p{N} ._()-]/gu, "_").trim() || "file";
}

/** Everything for one client as a zip: files by item, plus typed answers as text files. Works for archived clients too. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const p = await currentPreparer();
  if (!p) return new Response("Not found", { status: 404 });
  const { id } = await params;
  const client = await db.client.findFirst({
    where: { id, preparerId: p.id },
    include: { items: { orderBy: { position: "asc" }, include: { files: { orderBy: { createdAt: "asc" } } } } },
  });
  if (!client) return new Response("Not found", { status: 404 });

  await logActivity({ preparerId: p.id, clientId: client.id, kind: "FILES_DOWNLOADED", actor: "preparer" });
  const zip = archiver("zip", { zlib: { level: 6 } });
  const out = new PassThrough();
  zip.pipe(out);
  (async () => {
    try {
      const used = new Set<string>();
      for (const item of client.items) {
        for (const f of item.files) {
          let name = `${safe(item.label)}/${safe(f.originalName)}`;
          for (let n = 2; used.has(name); n++) name = `${safe(item.label)}/${n}-${safe(f.originalName)}`;
          used.add(name);
          zip.append(await storage().get(f.storageKey), { name, date: f.createdAt });
        }
        if (item.answer) zip.append(item.answer.replace(/\n/g, "\r\n") + "\r\n", { name: `${safe(item.label)}/${safe(item.label)}.txt`, date: item.answeredAt ?? new Date() });
      }
      // Every typed answer in one file, ready to paste into a site.
      const answered = client.items.filter((i) => i.answer);
      if (answered.length) {
        const all = answered.map((i) => `${i.label}\r\n${"-".repeat(Math.min(i.label.length, 60))}\r\n${i.answer!.replace(/\n/g, "\r\n")}\r\n`).join("\r\n");
        zip.append(all, { name: "All answers.txt" });
      }
      await zip.finalize();
    } catch {
      zip.abort();
      out.destroy(new Error("zip failed"));
    }
  })();

  const filename = `${safe(client.lastName)}-${safe(client.firstName)}${client.project ? `-${safe(client.project)}` : ""}.zip`.replace(/ /g, "_").replace(/"/g, "");
  return new Response(Readable.toWeb(out) as ReadableStream, {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
