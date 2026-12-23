import Link from "next/link";
import { notFound } from "next/navigation";
import { markPaidAction } from "@/app/actions/jobs";
import { requireOwner } from "@/lib/auth";
import { db } from "@/lib/db";
import { draftingEnabled } from "@/lib/draft";
import { fmtDateTime } from "@/lib/format";
import { readProposal } from "@/lib/jobs";
import { blankProposal } from "@/lib/proposal";
import { Editor } from "./Editor";

export const dynamic = "force-dynamic";
export const metadata = { title: "Desk" };

const VIA = { CARD: "by card", PLAN: "from their monthly plan", DESK: "marked by you" };

export default async function DeskJob({ params }: { params: Promise<{ id: string }> }) {
  await requireOwner();
  const { id } = await params;
  const job = await db.job.findUnique({ where: { id }, include: { preparer: true, photos: { orderBy: { createdAt: "asc" } } } });
  if (!job) notFound();
  const c = job.preparer;
  const draft = readProposal(job.draft);
  return (
    <>
      <Link href="/desk" className="back">Back to the desk</Link>
      <div className="spread" style={{ marginBottom: 18 }}>
        <div><h1 style={{ margin: 0 }}>{c.company ?? c.name}, for {job.customerName}</h1><span className="muted">{job.address}</span></div>
        {job.paidAt ? (
          <span className="pill go">Paid {VIA[job.paidVia ?? "DESK"]}</span>
        ) : job.sent ? (
          <form action={markPaidAction.bind(null, job.id)}><button className="btn secondary small">Mark $50 as paid</button></form>
        ) : null}
      </div>
      <div className="desk">
        <aside>
          {job.status === "CHANGES" && <div className="card"><h2>They asked for a change</h2><p className="notes" data-testid="change">{job.changeNote}</p></div>}
          <div className="card">
            <h2>What they sent</h2>
            <p className="notes">{job.notes}</p>
            {job.photos.length > 0 && (
              <div className="photos">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {job.photos.map((f, i) => <a key={f.id} href={`/api/jobs/${job.id}/photos/${f.id}`} target="_blank" rel="noreferrer"><img src={`/api/jobs/${job.id}/photos/${f.id}`} alt={`Job photo ${i + 1}`} /></a>)}
              </div>
            )}
            <p className="muted" style={{ margin: "14px 0 0" }}>
              {c.name}, <a href={`mailto:${c.email}`}>{c.email}</a>{c.phone && <>, <a href={`tel:${c.phone}`}>{c.phone}</a></>}<br />
              {c.license ? <>CSLB license {c.license}. <a href="https://www.cslb.ca.gov/OnlineServices/CheckLicenseII/CheckLicense.aspx" target="_blank" rel="noreferrer">Look it up</a></> : "No CSLB license number on file"}
              {job.sentAt && <><br />Last sent back {fmtDateTime(job.sentAt)}</>}
            </p>
          </div>
        </aside>
        <Editor
          jobId={job.id}
          initial={draft ?? blankProposal(job)}
          notes={`${job.notes}\n${job.changeNote ?? ""}`}
          license={c.license}
          canDraft={draftingEnabled()}
          hasPhotos={job.photos.length > 0}
          sentBefore={!!job.sent}
        />
      </div>
    </>
  );
}
