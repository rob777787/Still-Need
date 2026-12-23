/**
 * Clears out old uploads from the tax version of Still Need: files whose owner chose a
 * retention period are still deleted on schedule. Set RETENTION_LOOP=0 to turn it off.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.RETENTION_LOOP === "0") return;
  const g = globalThis as unknown as { __snLoop?: boolean };
  if (g.__snLoop) return;
  g.__snLoop = true;
  const { purgeExpiredFiles } = await import("./lib/retention");
  const tick = () => purgeExpiredFiles().catch((e) => console.error("retention pass failed", (e as Error).message));
  setTimeout(tick, 10_000);
  setInterval(tick, 6 * 3600_000);
}
