/** Make a phone photo small enough to send from a job site. Also drops its location data. */
export async function shrink(file: File, max: number, type: "image/jpeg" | "image/png"): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * k);
  c.height = Math.round(bmp.height * k);
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("no image"))), type, 0.82));
}

export async function sendImage(url: string, image: Blob): Promise<string | null> {
  const form = new FormData();
  form.set("file", image, "photo");
  try {
    const r = await fetch(url, { method: "POST", body: form });
    return r.ok ? null : ((await r.json().catch(() => null))?.error ?? "Upload failed. Try again.");
  } catch {
    return "No connection. Try again.";
  }
}
