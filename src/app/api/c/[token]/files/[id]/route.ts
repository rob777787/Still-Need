import { db } from "@/lib/db";
import { resolveToken } from "@/lib/links";
import { isPlainHttp } from "@/lib/request";
import { serveFile } from "@/lib/serve";

export const dynamic = "force-dynamic";

/** Client file access: only files of the one client this exact live token belongs to. */
export async function GET(req: Request, { params }: { params: Promise<{ token: string; id: string }> }) {
  if (isPlainHttp(req.headers)) return new Response("HTTPS required", { status: 403 });
  const { token, id } = await params;
  const link = await resolveToken(token);
  if (!link) return new Response("This link is no longer valid.", { status: 404 });
  const f = await db.storedFile.findFirst({ where: { id, clientId: link.clientId } });
  if (!f) return new Response("Not found", { status: 404 });
  return serveFile(f, false);
}
