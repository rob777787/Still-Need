import Link from "next/link";
import { requireOwner } from "@/lib/auth";
import { db } from "@/lib/db";
import { fmtDateTime } from "@/lib/format";
import { readProposal } from "@/lib/jobs";
import { money, totalOf } from "@/lib/proposal";

export const dynamic = "force-dynamic";
export const metadata = { title: "Desk" };

const list = (where: object, orderBy: object) =>
  db.job.findMany({ where, orderBy, take: 100, include: { preparer: { select: { name: true, company: true } } } });

export default async function Desk() {
  await requireOwner();
  const [todo, done] = await Promise.all([
    list({ status: { in: ["NEW", "CHANGES"] } }, { createdAt: "asc" }),
    list({ status: "READY" }, { sentAt: "desc" }),
  ]);
  const rows = (jobs: typeof todo) => (
    <ul className="joblist">
      {jobs.map((j) => {
        const sent = readProposal(j.sent);
        const ready = j.status === "READY";
        return (
          <li key={j.id}>
            <Link href={`/desk/${j.id}`}>
              <span><b>{j.preparer.company ?? j.preparer.name}</b><small>For {j.customerName}, came in {fmtDateTime(j.createdAt)}</small></span>
              <span className="amt">{sent ? money(totalOf(sent)) : ""}</span>
              <span className={`pill ${ready ? (j.paidAt ? "go" : "") : "act"}`}>{ready ? (j.paidAt ? "Paid" : "Not paid yet") : j.status === "NEW" ? "New" : "Change asked"}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
  return (
    <>
      <h1>{todo.length === 0 ? "Nothing waiting" : `${todo.length} to write up`}</h1>
      {todo.length > 0 ? rows(todo) : <p className="muted">New jobs show up here, and you get an email.</p>}
      {done.length > 0 && <><h2 style={{ marginTop: 38 }}>Sent back to contractors</h2>{rows(done)}</>}
    </>
  );
}
