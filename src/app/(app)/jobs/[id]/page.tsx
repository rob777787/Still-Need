import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteJobAction, payForJobAction, usePlanAction } from "@/app/actions/jobs";
import { ProposalView } from "@/app/components/ProposalView";
import { requirePreparer } from "@/lib/auth";
import { cardsEnabled, onPlan, planLeft } from "@/lib/billing";
import { db } from "@/lib/db";
import { readProposal, shareUrl } from "@/lib/jobs";
import { jobLabel } from "@/lib/jobstatus";
import { ChangeForm, ShareBox } from "./JobForms";

export const dynamic = "force-dynamic";
export const metadata = { title: "Job" };

export default async function JobPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ paid?: string }> }) {
  const p = await requirePreparer();
  const { id } = await params;
  const job = await db.job.findFirst({ where: { id, preparerId: p.id }, include: { photos: { orderBy: { createdAt: "asc" }, select: { id: true } } } });
  if (!job) notFound();
  const justPaid = (await searchParams).paid === "1";
  const sent = readProposal(job.sent);
  const label = jobLabel(job);
  const ready = job.status === "READY" && !!sent;
  const left = await planLeft(p);
  const support = process.env.SUPPORT_EMAIL;
  return (
    <div className="col">
      <Link href="/dashboard" className="back">Back to your jobs</Link>
      <div className="spread" style={{ marginBottom: 18 }}>
        <div><h1 style={{ margin: 0 }}>{job.customerName}</h1><span className="muted">{job.address}</span></div>
        <span className={`pill ${label.tone}`}>{label.text}</span>
      </div>

      {job.status === "NEW" && <div className="card"><h2>We have it</h2><p style={{ margin: 0 }}>We&apos;ll check your numbers, write it up, and email {p.email} when it&apos;s ready.</p></div>}
      {job.status === "CHANGES" && <div className="card"><h2>We&apos;re making your change</h2><p className="notes">{job.changeNote}</p></div>}

      {ready && !job.paidAt && (
        <div className="card" data-testid="pay">
          <h2>Look it over, then unlock it</h2>
          <p>Check every price, date and name below. When it&apos;s right, pay and you get the clean PDF and a link to text your customer.</p>
          {justPaid ? (
            <div className="notice">Thanks. Your payment is going through. <a href={`/jobs/${job.id}?paid=1`}>Refresh</a> in a few seconds.</div>
          ) : left > 0 ? (
            <form action={usePlanAction.bind(null, job.id)}><button className="btn">Use one of your {left} left this month</button></form>
          ) : cardsEnabled() ? (
            <>
              {onPlan(p) && <p>You&apos;ve used all ten this month, so this one is $50.</p>}
              <form action={payForJobAction.bind(null, job.id)}><button className="btn">Pay $50</button></form>
            </>
          ) : (
            <p style={{ margin: 0 }}><b>This one is $50.</b> {support ? <>Email <a href={`mailto:${support}`}>{support}</a> to pay, and we&apos;ll unlock it.</> : "Contact us to pay, and we'll unlock it."}</p>
          )}
        </div>
      )}
      {ready && job.paidAt && <ShareBox url={await shareUrl(job.id)} pdf={`/api/jobs/${job.id}/pdf?download=1`} customer={job.customerName} />}

      {sent && (
        <section style={{ marginTop: 18 }}>
          <ProposalView p={sent} />
          <p style={{ marginTop: 10 }}><a href={`/api/jobs/${job.id}/pdf`} target="_blank" rel="noreferrer">See how the page looks</a>{!job.paidAt && " (marked as a preview until it's paid)"}</p>
        </section>
      )}
      {ready && <div className="card"><h2>Something to change?</h2><ChangeForm jobId={job.id} /></div>}

      <div className="card" style={{ marginTop: 18 }}>
        <h2>What you sent</h2>
        <p className="notes">{job.notes}</p>
        {job.photos.length > 0 && (
          <div className="photos">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {job.photos.map((f, i) => <a key={f.id} href={`/api/jobs/${job.id}/photos/${f.id}`}><img src={`/api/jobs/${job.id}/photos/${f.id}`} alt={`Job photo ${i + 1}`} /></a>)}
          </div>
        )}
        <details style={{ marginTop: 18 }}>
          <summary>Delete this job</summary>
          <p className="muted" style={{ marginTop: 8 }}>This deletes the notes, photos and proposal. The link you texted stops working. There&apos;s no undo or refund.</p>
          <form action={deleteJobAction.bind(null, job.id)}><button className="btn danger small">Delete it</button></form>
        </details>
      </div>
    </div>
  );
}
