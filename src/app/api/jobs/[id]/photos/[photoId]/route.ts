import { currentPreparer, isOwner } from "@/lib/auth";
import { db } from "@/lib/db";
import { serveImage } from "@/lib/serve";

export const dynamic = "force-dynamic";

export async function GET(_: Request, { params }: { params: Promise<{ id: string; photoId: string }> }) {
  const p = await currentPreparer();
  const { id, photoId } = await params;
  const f = p && (await db.jobPhoto.findFirst({ where: { id: photoId, jobId: id, ...(isOwner(p) ? {} : { preparerId: p.id }) } }));
  return f ? serveImage(f.storageKey, f.mimeType) : new Response("Not found", { status: 404 });
}
