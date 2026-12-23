import Link from "next/link";
import { redirect } from "next/navigation";
import { currentPreparer } from "@/lib/auth";

export default async function Home({ searchParams }: { searchParams: Promise<{ deleted?: string }> }) {
  const { deleted } = await searchParams;
  if (!deleted && (await currentPreparer())) redirect("/dashboard");
  return (
    <main>
      {deleted && <div className="banner">Your account and everything in it is deleted.</div>}
      <section className="hero">
        <div className="wrap">
          <div>
            <h1>You price the job.<br />We write it up.</h1>
            <p className="lede">Send us your notes, photos and prices. We send back a clean one-page proposal you can forward to your customer.</p>
            <Link href="/signup" className="btn">Send your first job</Link>
            <p className="fine">$50 a proposal. You pay when it&apos;s ready, not before.</p>
          </div>
          <div className="turn">
            <a href="/sample-proposal.pdf">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img className="sheet" src="/sample-proposal.png" width={1020} height={1320} alt="Sample one-page proposal for an exterior repaint: six priced lines, a $7,850 total, five working days, what is not included, and a payment schedule." />
            </a>
            <p className="msg">Repaint outside, stucco. wash + prep 1950, prime 620, walls 2 coats 3100, trim 1480, doors 540, cleanup 160. 5 days, can start jan 11. not doing rotted wood or the fence</p>
          </div>
        </div>
      </section>
      <section className="sec" id="how">
        <div className="wrap">
          <h2>From your notes to their inbox</h2>
          <ol className="steps">
            <li><h3>Send the job</h3><p>Type it the way you&apos;d text it. Add your prices and a few photos from your phone.</p></li>
            <li><h3>We write it and check it</h3><p>A person goes over every price against your notes. If something is missing, we ask you. We never guess a number.</p></li>
            <li><h3>Text it to your customer</h3><p>You look it over, then send the link or the PDF. It has your company name and logo on it, not ours.</p></li>
          </ol>
        </div>
      </section>
      <section className="sec alt">
        <div className="wrap split">
          <h2>What&apos;s on the page</h2>
          <div>
            <h3>Every part of the job, priced</h3><p>Line items in words a homeowner understands, and a total that adds up.</p>
            <h3>How long, and what&apos;s not included</h3><p>Start date, working days, and the things you&apos;re not doing, in writing before anyone argues about them.</p>
            <h3>When they pay</h3><p>A payment schedule that keeps the deposit inside California&apos;s limit of 10% or $1,000, whichever is less.</p>
            <p><a href="/sample-proposal.pdf">Open the sample proposal</a></p>
          </div>
        </div>
      </section>
      <section className="sec" id="price">
        <div className="wrap">
          <h2>Two ways to pay</h2>
          <div className="prices">
            <div><strong>$50</strong><p>One proposal. See it first, pay when it&apos;s right.</p></div>
            <div><strong>$200</strong><p>A month, for up to ten proposals. Cancel any time.</p></div>
          </div>
          <p style={{ marginTop: 28 }}><Link href="/signup" className="btn">Send your first job</Link></p>
        </div>
      </section>
    </main>
  );
}
