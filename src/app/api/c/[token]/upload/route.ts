import { db } from "@/lib/db";
import { resolveToken } from "@/lib/links";
import { rateLimit, limits } from "@/lib/ratelimit";
import { ipFromHeaders, isPlainHttp } from "@/lib/request";
import { ACCEPTED_TYPES_TEXT, cleanFileName, MAX_UPLOAD_BYTES, MAX_UPLOAD_MB, sniff } from "@/lib/filetype";
import { newStorageKey, storage } from "@/lib/storage";
import { sha256 } from "@/lib/crypto";
import { logActivity } from "@/lib/activity";
import { notifyPreparerOfUpload } from "@/lib/notify";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const json = (status: number, body: object) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
const INVALID = { error: "This link is no longer valid." };

/**
 * Public upload. The token grants access to its one client only.
 * The item flips to "received" only after the file is fully stored and recorded.
 */
export async function POST(req: Request, { params }: { params: Promise<{ token: string }> }) {
  if (isPlainHttp(req.headers)) return new Response("HTTPS required", { status: 403 });
  const { token } = await params;
  const ip = ipFromHeaders(req.headers);
  if (
    !(await rateLimit("upload-ip", ip, limits.upload.limit, limits.upload.window)) ||
    !(await rateLimit("upload-token", sha256(token), limits.uploadPerToken.limit, limits.uploadPerToken.window))
  ) {
    return json(429, { error: "Too many uploads in a short time. Wait a few minutes and try again." });
  }

  const link = await resolveToken(token);
  if (!link) return json(404, INVALID);

  const len = Number(req.headers.get("content-length"));
  if (!len) return json(411, { error: "Upload failed. Please try again." });
  if (len > MAX_UPLOAD_BYTES + 64 * 1024) return json(413, { error: `That file is too big. The limit is ${MAX_UPLOAD_MB} MB.` });

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return json(400, { error: "Upload failed. Please try again." });
  }
  const itemId = form.get("itemId");
  const file = form.get("file");
  if (typeof itemId !== "string" || !(file instanceof File)) return json(400, { error: "Upload failed. Please try again." });

  const item = await db.item.findFirst({ where: { id: itemId, clientId: link.clientId } });
  if (!item || item.override === "NOT_NEEDED") return json(404, { error: "That isn't on your list." });

  if (file.size === 0) return json(400, { error: "That file is empty." });
  if (file.size > MAX_UPLOAD_BYTES) return json(413, { error: `That file is too big. The limit is ${MAX_UPLOAD_MB} MB.` });

  const buf = Buffer.from(await file.arrayBuffer());
  const type = sniff(buf, file.name); // decided by the bytes, not the name or the browser's claim
  if (!type) return json(415, { error: `That file type isn't accepted. ${ACCEPTED_TYPES_TEXT}` });

  const key = newStorageKey();
  try {
    await storage().put(key, buf, type.mime);
  } catch {
    return json(500, { error: "We couldn't save that file. Please try again." });
  }
  let saved;
  try {
    saved = await db.storedFile.create({
      data: {
        itemId: item.id,
        clientId: link.clientId,
        preparerId: link.client.preparerId,
        storageKey: key,
        originalName: cleanFileName(file.name, type.ext),
        mimeType: type.mime,
        sizeBytes: buf.length,
      },
    });
    if (item.clientDoesNotHave) await db.item.update({ where: { id: item.id }, data: { clientDoesNotHave: null } });
  } catch {
    await storage().remove(key);
    return json(500, { error: "We couldn't save that file. Please try again." });
  }

  await logActivity({ preparerId: link.client.preparerId, clientId: link.clientId, kind: "CLIENT_UPLOAD", actor: "client", detail: `${item.label}: ${saved.originalName}` });
  const files = await db.storedFile.findMany({ where: { itemId: item.id }, orderBy: { createdAt: "asc" }, select: { id: true, originalName: true } });
  // Don't make the client wait for the preparer's email.
  void notifyPreparerOfUpload(link.clientId, files.length === 1 && item.override === null).catch(() => {});
  return json(200, { ok: true, itemId: item.id, file: { id: saved.id, name: saved.originalName }, files: files.map((f) => ({ id: f.id, name: f.originalName })) });
}
