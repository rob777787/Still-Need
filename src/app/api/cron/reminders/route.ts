import { safeEqual } from "@/lib/crypto";
import { env } from "@/lib/env";
import { runReminderPass } from "@/lib/reminders";
import { purgeExpiredFiles } from "@/lib/retention";

export const dynamic = "force-dynamic";

/**
 * Run the reminder rule. Call it from a scheduler (hourly is plenty) with
 * Authorization: Bearer $CRON_SECRET. Running it twice never double-sends.
 */
export async function POST(req: Request) {
  const secret = env.cronSecret();
  const auth = req.headers.get("authorization") ?? "";
  if (!secret || !safeEqual(auth, `Bearer ${secret}`)) return new Response("Not found", { status: 404 });
  const result = await runReminderPass();
  const purge = await purgeExpiredFiles();
  return Response.json({ ...result, expiredFilesDeleted: purge.deleted });
}
