import type { JobStatus } from "@prisma/client";

/** What a contractor sees next to a job. */
export function jobLabel(j: { status: JobStatus; paidAt: Date | null }): { text: string; tone: "" | "go" | "act" } {
  if (j.status === "NEW") return { text: "We're writing it up", tone: "" };
  if (j.status === "CHANGES") return { text: "Making your change", tone: "" };
  return j.paidAt ? { text: "Ready to send", tone: "go" } : { text: "Ready to look over", tone: "act" };
}
