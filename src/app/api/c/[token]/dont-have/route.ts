import { db } from "@/lib/db";
import { logActivity } from "@/lib/activity";
import { resolveToken } from "@/lib/links";
import { rateLimit, limits } from "@/lib/ratelimit";
import { ipFromHeaders, isPlainHttp } from "@/lib/request";

export const dynamic = "force-dynamic";

/** "I don't have this": flags the item for the preparer. It does not remove the item. */
export async function POST(req: Request, { params }: { params: Promise<{ token: string }> }) {
  if (isPlainHttp(req.headers)) return new Response("HTTPS required", { status: 403 });
  const { token } = await params;
  if (!(await rateLimit("upload-ip", ipFromHeaders(req.headers), limits.upload.limit, limits.upload.window))) {
    return Response.json({ error: "Too many requests. Wait a few minutes." }, { status: 429 });
  }
  const link = await resolveToken(token);
  if (!link) return Response.json({ error: "This link is no longer valid." }, { status: 404 });
  let body: { itemId?: unknown; undo?: unknown };
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Bad request" }, { status: 400 });
  }
  if (typeof body.itemId !== "string") return Response.json({ error: "Bad request" }, { status: 400 });
  const r = await db.item.updateMany({
    where: { id: body.itemId, clientId: link.clientId },
    data: { clientDoesNotHave: body.undo === true ? null : new Date() },
  });
  if (r.count === 0) return Response.json({ error: "That document isn't on your list." }, { status: 404 });
  if (body.undo !== true) {
    const item = await db.item.findUnique({ where: { id: body.itemId }, select: { label: true } });
    await logActivity({ preparerId: link.client.preparerId, clientId: link.clientId, kind: "CLIENT_DOES_NOT_HAVE", actor: "client", detail: item?.label });
  }
  return Response.json({ ok: true });
}
