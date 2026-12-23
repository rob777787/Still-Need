import Link from "next/link";
import { requirePreparer } from "@/lib/auth";
import { db } from "@/lib/db";
import { fmtDate } from "@/lib/format";
import { readProposal } from "@/lib/jobs";
import { jobLabel } from "@/lib/jobstatus";
import { money, totalOf } from "@/lib/proposal";

export const dynamic = "force-dynamic";
export const metadata = { title: "Jobs" };

export default async function Dashboard() {
  const p = await requirePreparer();
  const jobs = await db.job.findMany({ where: { preparerId: p.id }, orderBy: { createdAt: "desc" }, take: 200 });
  return (
    <>
      <div className="spread"><h1 style={{ margin: 0 }}>Your jobs</h1><Link href="/jobs/new" className="btn">Send a job</Link></div>
      {jobs.length === 0 ? (
        <div className="card empty" style={{ marginTop: 18 }}>
          <h2>Got a bid you still need to send?</h2>
          <p className="muted">Type it the way you&apos;d text it, add your prices, and we&apos;ll write up the proposal.</p>
        </div>
      ) : (
        <ul className="joblist">
          {jobs.map((j) => {
            const s = jobLabel(j);
            const sent = readProposal(j.sent);
            return (
              <li key={j.id}>
                <Link href={`/jobs/${j.id}`}>
                  <span><b>{j.customerName}</b><small>{j.address}, sent {fmtDate(j.createdAt)}</small></span>
                  <span className="amt">{sent ? money(totalOf(sent)) : ""}</span>
                  <span className={`pill ${s.tone}`}>{s.text}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
