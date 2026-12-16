import type { ActivityKind } from "@prisma/client";
import { db } from "./db";

/** Record who did what. Never pass file contents, tokens or passwords as detail. */
export async function logActivity(e: { preparerId: string; clientId?: string | null; kind: ActivityKind; actor: "preparer" | "client" | "system"; detail?: string }) {
  try {
    await db.activityEvent.create({ data: { preparerId: e.preparerId, clientId: e.clientId ?? null, kind: e.kind, actor: e.actor, detail: e.detail?.slice(0, 300) } });
  } catch (err) {
    console.error("activity log write failed", (err as Error).message);
  }
}

export const ACTIVITY_TEXT: Record<ActivityKind, string> = {
  CLIENT_UPLOAD: "Client uploaded",
  CLIENT_DOES_NOT_HAVE: "Client said they don't have",
  CLIENT_ANSWERED: "Client answered",
  FILE_VIEWED: "You opened",
  FILES_DOWNLOADED: "You downloaded all files",
  FILE_DELETED: "You deleted",
  FILES_EXPIRED: "Files deleted automatically",
  LINK_CREATED: "Link created",
  LINK_REVOKED: "Link revoked",
  LINK_EMAILED: "Link emailed",
  REMINDER_SENT: "Reminder sent",
  CLIENT_ARCHIVED: "Client archived",
  CLIENT_UNARCHIVED: "Client unarchived",
  LOGIN: "Signed in",
  LOGIN_FAILED: "Failed sign-in attempt",
  PASSWORD_CHANGED: "Password changed",
  TWO_STEP_ON: "Two-step login turned on",
  TWO_STEP_OFF: "Two-step login turned off",
  EMAIL_CHANGED: "Email address changed",
};
