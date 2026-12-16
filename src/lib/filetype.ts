/** Allowed upload types, identified by their leading bytes, never by the file name. */
export type Sniffed = { mime: string; ext: string };

const HEIC_BRANDS = new Set(["heic", "heix", "hevc", "hevx", "heim", "heis", "mif1", "msf1"]);

export const MAX_UPLOAD_MB = 25;
export const MAX_UPLOAD_BYTES = MAX_UPLOAD_MB * 1024 * 1024;

/** Shown to clients when a file is refused. */
export const ACCEPTED_TYPES_TEXT = "Send an image (JPEG, PNG, WebP, GIF, HEIC, SVG), a PDF, a design file (AI, EPS, PSD), a Word document or a ZIP.";

/** Types a browser may show in a tab. Everything else is always downloaded, never opened. */
export const INLINE_TYPES = new Set(["image/jpeg", "image/png", "image/gif", "image/webp", "application/pdf"]);

const ascii = (buf: Uint8Array, from: number, to: number) => String.fromCharCode(...buf.slice(from, to));
const OFFICE: Record<string, string> = {
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
};

export function sniff(buf: Uint8Array, name = ""): Sniffed | null {
  const nameExt = name.toLowerCase().split(".").pop() ?? "";
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return { mime: "image/jpeg", ext: "jpg" };
  if (buf.length >= 8 && [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((b, i) => buf[i] === b)) return { mime: "image/png", ext: "png" };
  if (buf.length >= 6 && (ascii(buf, 0, 6) === "GIF87a" || ascii(buf, 0, 6) === "GIF89a")) return { mime: "image/gif", ext: "gif" };
  if (buf.length >= 12 && ascii(buf, 0, 4) === "RIFF" && ascii(buf, 8, 12) === "WEBP") return { mime: "image/webp", ext: "webp" };
  // Illustrator .ai files saved with PDF compatibility start like a PDF too.
  if (buf.length >= 5 && ascii(buf, 0, 5) === "%PDF-") return nameExt === "ai" ? { mime: "application/illustrator", ext: "ai" } : { mime: "application/pdf", ext: "pdf" };
  if (buf.length >= 4 && ascii(buf, 0, 4) === "%!PS") return { mime: "application/postscript", ext: nameExt === "ai" ? "ai" : "eps" };
  if (buf.length >= 4 && buf[0] === 0xc5 && buf[1] === 0xd0 && buf[2] === 0xd3 && buf[3] === 0xc6) return { mime: "application/postscript", ext: "eps" };
  if (buf.length >= 4 && ascii(buf, 0, 4) === "8BPS") return { mime: "image/vnd.adobe.photoshop", ext: "psd" };
  if (buf.length >= 12 && ascii(buf, 4, 8) === "ftyp" && HEIC_BRANDS.has(ascii(buf, 8, 12))) return { mime: "image/heic", ext: "heic" };
  if (buf.length >= 4 && buf[0] === 0x50 && buf[1] === 0x4b && buf[2] === 0x03 && buf[3] === 0x04) {
    return OFFICE[nameExt] ? { mime: OFFICE[nameExt], ext: nameExt } : { mime: "application/zip", ext: "zip" };
  }
  if (isSvg(buf)) return { mime: "image/svg+xml", ext: "svg" };
  return null;
}

/** An SVG is text, so look for the root tag near the start. It is never shown inline (it can hold scripts). */
function isSvg(buf: Uint8Array) {
  const head = Buffer.from(buf.subarray(0, 4096)).toString("utf8").replace(/^﻿/, "").trimStart();
  if (!head.startsWith("<")) return false;
  return /<svg[\s>]/i.test(head) && /^(<\?xml[^>]*>\s*)?(<!--[\s\S]*?-->\s*)*(<!DOCTYPE[^>]*>\s*)?(<!--[\s\S]*?-->\s*)*<svg[\s>]/i.test(head);
}

/** Keep a readable, harmless display name that ends in the real type's extension. */
export function cleanFileName(name: string, ext: string): string {
  let base = name
    .replace(/[\\/]/g, "_")
    .replace(/[^\p{L}\p{N} ._()-]/gu, "")
    .trim()
    .slice(0, 120);
  if (!base) return `upload.${ext}`;
  const have = base.toLowerCase().split(".").pop();
  const same = have === ext || (ext === "jpg" && have === "jpeg") || (ext === "heic" && have === "heif");
  if (!base.includes(".") || !same) base = `${base}.${ext}`;
  return base;
}
