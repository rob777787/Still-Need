import "server-only";
import { MAX_IMAGE_BYTES, sniffImage } from "./filetype";
import { isPlainHttp } from "./request";
import { rateLimit, limits } from "./ratelimit";
import { newStorageKey, storage } from "./storage";

/** Read one image from a form post and store it. Returns a ready-made error response when it can't. */
export async function takeImage(req: Request, accountId: string): Promise<Response | { key: string; mime: string; size: number }> {
  const fail = (status: number, error: string) => Response.json({ error }, { status });
  if (isPlainHttp(req.headers)) return new Response("HTTPS required", { status: 403 });
  if (!(await rateLimit("upload", accountId, limits.upload.limit, limits.upload.window))) return fail(429, "Too many uploads. Wait a bit and try again.");
  const len = Number(req.headers.get("content-length"));
  if (!len) return fail(411, "Upload failed. Try again.");
  if (len > MAX_IMAGE_BYTES + 64 * 1024) return fail(413, "That photo is too big.");
  const file = await req.formData().then((f) => f.get("file")).catch(() => null);
  if (!(file instanceof File) || !file.size || file.size > MAX_IMAGE_BYTES) return fail(400, "Upload failed. Try again.");
  const buf = Buffer.from(await file.arrayBuffer());
  const mime = sniffImage(buf);
  if (!mime) return fail(415, "Only photos work here (JPEG or PNG).");
  const key = newStorageKey();
  try {
    await storage().put(key, buf, mime);
  } catch {
    return fail(500, "We couldn't save that photo. Try again.");
  }
  return { key, mime, size: buf.length };
}
