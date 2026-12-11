import { currentPreparer } from "@/lib/auth";
import { db } from "@/lib/db";
import { serveFile } from "@/lib/serve";
import { logActivity } from "@/lib/activity";

export const dynamic = "force-dynamic";

/** Preparer file access. The query itself requires the file to belong to the signed-in preparer. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const p = await currentPreparer();
  if (!p) return new Response("Not found", { status: 404 });
  const { id } = await params;
  const f = await db.storedFile.findFirst({ where: { id, preparerId: p.id, client: { preparerId: p.id } } });
  if (!f) return new Response("Not found", { status: 404 });
  await logActivity({ preparerId: p.id, clientId: f.clientId, kind: "FILE_VIEWED", actor: "preparer", detail: f.originalName });
  return serveFile(f, new URL(req.url).searchParams.get("download") === "1");
}
