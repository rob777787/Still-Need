import { notFound } from "next/navigation";
import { requirePreparer } from "@/lib/auth";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { fmtDateTime } from "@/lib/format";

export const dynamic = "force-dynamic";

/** Development only: emails this preparer's account would have sent. */
export default async function DevInbox() {
  if (!env.devInboxEnabled()) notFound();
  const p = await requirePreparer();
  const emails = await db.outboundEmail.findMany({ where: { preparerId: p.id }, orderBy: { createdAt: "desc" }, take: 100 });
  return (
    <>
      <h1>Dev inbox</h1>
      <p className="muted">In development, email is not sent. It is written to the server log and shown here. Only you can see your own account&apos;s emails. This page does not exist in production.</p>
      {emails.length === 0 ? (
        <div className="card empty"><h2>No emails yet</h2><p>Email a client their link or send a reminder and it shows up here.</p></div>
      ) : (
        emails.map((e) => (
          <div className="card" key={e.id} data-testid="email">
            <div className="spread"><b>{e.subject}</b><small>{fmtDateTime(e.createdAt)}</small></div>
            <div className="muted" style={{ marginBottom: 8 }}>To: {e.to}</div>
            <pre style={{ whiteSpace: "pre-wrap", margin: 0, font: "inherit" }}>{e.text}</pre>
          </div>
        ))
      )}
    </>
  );
}
