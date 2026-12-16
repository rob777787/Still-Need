import { db } from "./db";
import { storage } from "./storage";
import { logActivity } from "./activity";

/**
 * For preparers who chose a retention period: delete uploaded files of clients
 * archived longer ago than that, and clear their typed answers. Client records and the activity log stay.
 */
export async function purgeExpiredFiles(now = new Date()) {
  const preparers = await db.preparer.findMany({ where: { retentionMonths: { not: null } }, select: { id: true, retentionMonths: true } });
  let deleted = 0;
  for (const p of preparers) {
    const cutoff = new Date(now);
    cutoff.setMonth(cutoff.getMonth() - p.retentionMonths!);
    const clients = await db.client.findMany({
      where: { preparerId: p.id, archivedAt: { lt: cutoff }, filesPurgedAt: null },
      include: { files: { select: { id: true, storageKey: true } } },
    });
    for (const c of clients) {
      for (const f of c.files) {
        await storage().remove(f.storageKey);
        await db.storedFile.delete({ where: { id: f.id } });
        deleted++;
      }
      await db.item.updateMany({ where: { clientId: c.id, answer: { not: null } }, data: { answer: null } });
      await db.client.update({ where: { id: c.id }, data: { filesPurgedAt: now } });
      await logActivity({ preparerId: p.id, clientId: c.id, kind: "FILES_EXPIRED", actor: "system", detail: `${c.files.length} file(s) and typed answers, ${p.retentionMonths} months after archiving` });
    }
  }
  return { deleted };
}
