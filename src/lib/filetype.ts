/** Allowed upload types, identified by their leading bytes, never by the file name. */
export type Sniffed = { mime: "image/jpeg" | "image/png" | "image/heic" | "application/pdf"; ext: string };

const HEIC_BRANDS = new Set(["heic", "heix", "hevc", "hevx", "heim", "heis", "mif1", "msf1"]);

export const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;

export function sniff(buf: Uint8Array): Sniffed | null {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return { mime: "image/jpeg", ext: "jpg" };
  if (
    buf.length >= 8 &&
    [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((b, i) => buf[i] === b)
  )
    return { mime: "image/png", ext: "png" };
  if (buf.length >= 5 && String.fromCharCode(...buf.slice(0, 5)) === "%PDF-") return { mime: "application/pdf", ext: "pdf" };
  if (buf.length >= 12 && String.fromCharCode(...buf.slice(4, 8)) === "ftyp") {
    const brand = String.fromCharCode(...buf.slice(8, 12));
    if (HEIC_BRANDS.has(brand)) return { mime: "image/heic", ext: "heic" };
  }
  return null;
}

/** Keep a readable, harmless display name. */
export function cleanFileName(name: string, ext: string): string {
  const base = name
    .replace(/[\\/]/g, "_")
    .replace(/[^\p{L}\p{N} ._()-]/gu, "")
    .trim()
    .slice(0, 120);
  if (!base) return `upload.${ext}`;
  return base;
}
