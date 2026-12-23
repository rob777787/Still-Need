/** Job photos and logos: JPEG or PNG, identified by their leading bytes, never by the file name. */
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export function sniffImage(buf: Uint8Array): "image/jpeg" | "image/png" | null {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image/jpeg";
  if (buf.length >= 8 && [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((b, i) => buf[i] === b)) return "image/png";
  return null;
}
