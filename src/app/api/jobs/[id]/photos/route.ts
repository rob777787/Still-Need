import { currentPreparer } from "@/lib/auth";
import { db } from "@/lib/db";
import { MAX_PHOTOS } from "@/lib/jobs";
import { storage } from "@/lib/storage";
import { takeImage } from "@/lib/upload";

export const dynamic = "force-dynamic";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const p = await currentPreparer();
  const { id } = await params;
  const job = p && (await db.job.findFirst({ where: { id, preparerId: p.id }, include: { _count: { select: { photos: true } } } }));
  if (!job) return Response.json({ error: "Not found" }, { status: 404 });
  if (job._count.photos >= MAX_PHOTOS) return Response.json({ error: `Up to ${MAX_PHOTOS} photos a job.` }, { status: 400 });
  const img = await takeImage(req, p.id);
  if (img instanceof Response) return img;
  try {
    await db.jobPhoto.create({ data: { jobId: id, preparerId: p.id, storageKey: img.key, mimeType: img.mime, sizeBytes: img.size } });
  } catch {
    await storage().remove(img.key);
    return Response.json({ error: "We couldn't save that photo. Try again." }, { status: 500 });
  }
  return Response.json({ ok: true });
}
