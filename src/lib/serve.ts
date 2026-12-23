import { storage } from "./storage";

const SAFE = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
};

/** Send a stored image. Never sniffed by the browser, never cached. */
export async function serveImage(storageKey: string, mimeType: string) {
  let data: Buffer;
  try {
    data = await storage().get(storageKey);
  } catch {
    return new Response("File not found", { status: 404 });
  }
  return new Response(new Uint8Array(data), {
    headers: { ...SAFE, "Content-Type": mimeType, "Content-Length": String(data.length), "Content-Security-Policy": "default-src 'none'; sandbox" },
  });
}

export function servePdf(data: Buffer, name: string, download: boolean) {
  return new Response(new Uint8Array(data), {
    headers: {
      ...SAFE,
      "Content-Type": "application/pdf",
      "Content-Length": String(data.length),
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename*=UTF-8''${encodeURIComponent(name)}`,
    },
  });
}
