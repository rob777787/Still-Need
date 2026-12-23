import { db } from "@/lib/db";
import { sha256 } from "@/lib/crypto";
import { jobPdf } from "@/lib/jobs";
import { rateLimit, limits } from "@/lib/ratelimit";
import { ipFromHeaders } from "@/lib/request";
import { servePdf } from "@/lib/serve";

export const dynamic = "force-dynamic";

/** What the contractor's customer opens. Only paid proposals, and only the checked version. */
export async function GET(req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const none = () => new Response("This link is no longer valid.", { status: 404 });
  if (!/^[A-Za-z0-9_-]{32}$/.test(token)) return none();
  if (!(await rateLimit("share", ipFromHeaders(req.headers), limits.share.limit, limits.share.window))) return new Response("Try again in a few minutes.", { status: 429 });
  const job = await db.job.findUnique({ where: { shareHash: sha256(token) }, select: { id: true, paidAt: true } });
  if (!job?.paidAt) return none();
  const out = await jobPdf(job.id, "sent", false);
  return out ? servePdf(out.pdf, out.name, false) : none();
}
