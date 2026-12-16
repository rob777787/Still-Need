import { storage } from "./storage";
import { INLINE_TYPES } from "./filetype";

/** Send a stored file. Never executed, never sniffed by the browser, never cached. */
export async function serveFile(f: { storageKey: string; mimeType: string; originalName: string }, download: boolean) {
  let data: Buffer;
  try {
    data = await storage().get(f.storageKey);
  } catch {
    return new Response("File not found", { status: 404 });
  }
  const name = encodeURIComponent(f.originalName);
  return new Response(new Uint8Array(data), {
    headers: {
      // Anything a browser could run (SVG, office files) is sent as a plain download.
      "Content-Type": INLINE_TYPES.has(f.mimeType) || download ? f.mimeType : "application/octet-stream",
      "Content-Length": String(data.length),
      "Content-Disposition": `${download || !INLINE_TYPES.has(f.mimeType) ? "attachment" : "inline"}; filename*=UTF-8''${name}`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox",
    },
  });
}
