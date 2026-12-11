/**
 * Runs the reminder rule in-process every REMINDER_INTERVAL_MINUTES (default 15).
 * Each pass is idempotent, so several app instances, or an external cron hitting
 * /api/cron/reminders as well, never double-send. Set REMINDER_LOOP=0 to turn it off.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (process.env.REMINDER_LOOP === "0") return;
  const g = globalThis as unknown as { __snReminderLoop?: boolean };
  if (g.__snReminderLoop) return;
  g.__snReminderLoop = true;
  const minutes = Math.max(1, Number(process.env.REMINDER_INTERVAL_MINUTES ?? 15));
  const { runReminderPass } = await import("./lib/reminders");
  const { purgeExpiredFiles } = await import("./lib/retention");
  const tick = async () => {
    try {
      const r = await runReminderPass();
      if (r.sent > 0) console.log(`reminders: sent ${r.sent} of ${r.checked} checked`);
      const purge = await purgeExpiredFiles();
      if (purge.deleted > 0) console.log(`retention: deleted ${purge.deleted} expired files`);
    } catch (e) {
      console.error("reminder pass failed", (e as Error).message);
    }
  };
  setTimeout(tick, 10_000);
  setInterval(tick, minutes * 60_000);
}
