import { currentPreparer, isOwner } from "@/lib/auth";
import { db } from "@/lib/db";
import { jobPdf } from "@/lib/jobs";
import { servePdf } from "@/lib/serve";

export const dynamic = "force-dynamic";

const gone = () => new Response("Not found", { status: 404 });

/** The contractor gets the last checked version. The owner can add ?draft=1 for the one being worked on. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const p = await currentPreparer();
  if (!p) return gone();
  const { id } = await params;
  const job = await db.job.findUnique({ where: { id }, select: { preparerId: true, paidAt: true } });
  const owner = isOwner(p);
  if (!job || (job.preparerId !== p.id && !owner)) return gone();
  const q = new URL(req.url).searchParams;
  const draft = owner && q.has("draft");
  const out = await jobPdf(id, draft ? "draft" : "sent", !draft && !job.paidAt);
  return out ? servePdf(out.pdf, out.name, q.has("download")) : gone();
}
