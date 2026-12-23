import { currentPreparer } from "@/lib/auth";
import { db } from "@/lib/db";
import { serveImage } from "@/lib/serve";
import { storage } from "@/lib/storage";
import { takeImage } from "@/lib/upload";

export const dynamic = "force-dynamic";

export async function GET() {
  const p = await currentPreparer();
  // The type is only a hint here; browsers read JPEG and PNG images from their bytes.
  return p?.logoKey ? serveImage(p.logoKey, "image/png") : new Response("Not found", { status: 404 });
}

export async function POST(req: Request) {
  const p = await currentPreparer();
  if (!p) return Response.json({ error: "Not found" }, { status: 404 });
  const img = await takeImage(req, p.id);
  if (img instanceof Response) return img;
  await db.preparer.update({ where: { id: p.id }, data: { logoKey: img.key } });
  if (p.logoKey) await storage().remove(p.logoKey);
  return Response.json({ ok: true });
}
