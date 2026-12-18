import { OVERDUE_AFTER_DAYS } from "./checklist";

export type ItemState = "missing" | "received" | "not_needed" | "in_person";

export function itemState(item: { override: "NOT_NEEDED" | "IN_PERSON" | null; _count?: { files: number }; files?: unknown[] }): ItemState {
  if (item.override === "NOT_NEEDED") return "not_needed";
  if (item.override === "IN_PERSON") return "in_person";
  const n = item._count?.files ?? item.files?.length ?? 0;
  return n > 0 ? "received" : "missing";
}

export type ClientStatus = "not_sent" | "waiting" | "overdue" | "complete";

export function clientStatus(args: {
  missing: number;
  activeItems: number;
  linkSentAt: Date | null | undefined;
  now?: Date;
}): ClientStatus {
  const { missing, activeItems, linkSentAt } = args;
  if (activeItems > 0 && missing === 0) return "complete";
  if (!linkSentAt) return "not_sent";
  const age = (args.now ?? new Date()).getTime() - linkSentAt.getTime();
  return age >= OVERDUE_AFTER_DAYS * 86400_000 ? "overdue" : "waiting";
}

export const STATUS_LABEL: Record<ClientStatus, string> = {
  not_sent: "Not sent",
  waiting: "Waiting",
  overdue: "Overdue",
  complete: "Complete",
};
