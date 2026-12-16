import { db } from "@/lib/db";
import { logActivity } from "@/lib/activity";
import { resolveToken } from "@/lib/links";
import { rateLimit, limits } from "@/lib/ratelimit";
import { ipFromHeaders, isPlainHttp } from "@/lib/request";
import { sha256 } from "@/lib/crypto";
import { notifyPreparerOfUpload } from "@/lib/notify";
import { MAX_ANSWER_CHARS } from "@/lib/checklist";

export const dynamic = "force-dynamic";


const json = (status: number, body: object) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

/** A typed answer for one item (about-us text, colors, links). An empty answer clears it. */
export async function POST(req: Request, { params }: { params: Promise<{ token: string }> }) {
  if (isPlainHttp(req.headers)) return new Response("HTTPS required", { status: 403 });
  const { token } = await params;
  if (
    !(await rateLimit("upload-ip", ipFromHeaders(req.headers), limits.upload.limit, limits.upload.window)) ||
    !(await rateLimit("upload-token", sha256(token), limits.uploadPerToken.limit, limits.uploadPerToken.window))
  ) {
    return json(429, { error: "Too many saves in a short time. Wait a few minutes and try again." });
  }
  const link = await resolveToken(token);
  if (!link) return json(404, { error: "This link is no longer valid." });
  if (Number(req.headers.get("content-length")) > 256 * 1024) return json(413, { error: "That's too long. Please shorten it." });

  let body: { itemId?: unknown; text?: unknown };
  try {
    body = await req.json();
  } catch {
    return json(400, { error: "That didn't save. Please try again." });
  }
  if (typeof body.itemId !== "string" || typeof body.text !== "string") return json(400, { error: "That didn't save. Please try again." });
  const text = body.text.replace(/\r\n/g, "\n").trim();
  if (text.length > MAX_ANSWER_CHARS) return json(413, { error: `That's too long. Keep it under ${MAX_ANSWER_CHARS.toLocaleString("en-US")} characters, or upload it as a file.` });

  const item = await db.item.findFirst({ where: { id: body.itemId, clientId: link.clientId } });
  if (!item || item.override === "NOT_NEEDED") return json(404, { error: "That isn't on your list." });

  const firstAnswer = !item.answer && !!text;
  const saved = await db.item.update({
    where: { id: item.id },
    data: text ? { answer: text, answeredAt: new Date(), clientDoesNotHave: null } : { answer: null, answeredAt: null },
    select: { id: true, answer: true, answeredAt: true },
  });
  // The activity log records which item was answered, never what was typed.
  if (text) {
    await logActivity({ preparerId: link.client.preparerId, clientId: link.clientId, kind: "CLIENT_ANSWERED", actor: "client", detail: item.label });
    const fileCount = await db.storedFile.count({ where: { itemId: item.id } });
    void notifyPreparerOfUpload(link.clientId, firstAnswer && fileCount === 0 && item.override === null).catch(() => {});
  }
  return json(200, { ok: true, itemId: saved.id, answer: saved.answer, answeredAt: saved.answeredAt });
}
