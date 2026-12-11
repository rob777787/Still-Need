import Link from "next/link";
import { HeroForm } from "./HeroForm";
import { planLabel, TRIAL_DAYS } from "@/lib/billing";

export default function Home() {
  return (
    <main>
      <section className="mk-hero">
        <div className="mk-wrap mk-hero-in">
          <div className="mk-hero-copy">
            <h1>Your clients still owe you documents. Still Need collects them.</h1>
            <p className="mk-lede">
              Tick what each client still owes and send one private link. They photograph each form from their phone,
              with no app, account or password. Reminders go out on their own and stop the moment the list is done.
            </p>
            <div className="mk-cta">
              <Link href="/signup" className="mk-btn">Start your free trial</Link>
              <a href="#how" className="mk-btn mk-btn-quiet">See how it works</a>
            </div>
          </div>
          <HeroForm />
        </div>
      </section>

      <section id="how" className="mk-sec">
        <div className="mk-wrap">
          <h2>Three steps, then you stop chasing</h2>
          <ol className="mk-steps">
            <li>
              <h3>Pick what&apos;s missing</h3>
              <p>Start from the usual list: W-2, 1099s, 1098, 1095, childcare, prior-year return, photo ID and more. Untick what doesn&apos;t apply, add anything unusual.</p>
            </li>
            <li>
              <h3>Send one link</h3>
              <p>Email it from Still Need, or copy a ready-made text into your own messages. The link opens only that client&apos;s list.</p>
            </li>
            <li>
              <h3>Watch it fill in</h3>
              <p>Each upload lands on the right row. Your client list shows who&apos;s waiting, who&apos;s overdue and who&apos;s done. Download everything for a client as one zip.</p>
            </li>
          </ol>
        </div>
      </section>

      <section className="mk-sec mk-split">
        <div className="mk-wrap mk-split-in">
          <div className="mk-phone" aria-hidden>
            <div className="mk-phone-screen">
              <div className="ph-hi">Hi Maria</div>
              <div className="ph-from"><b>Dana Reyes, EA</b> needs these for your 2026 taxes.</div>
              <div className="ph-item done"><span className="ph-check">✓</span>W-2<small>W2-Acme-Corp.pdf</small></div>
              <div className="ph-item"><span className="ph-dot" />1099-INT
                <div className="ph-btns"><span>Take photo</span><span className="alt">Upload file</span></div>
              </div>
              <div className="ph-item"><span className="ph-dot" />Photo ID
                <div className="ph-btns"><span>Take photo</span><span className="alt">Upload file</span></div>
              </div>
            </div>
          </div>
          <div>
            <h2>Built for the client who never answers email</h2>
            <ul className="mk-list">
              <li><b>Opens on any phone.</b> One page, big buttons, their name and yours at the top so it doesn&apos;t look like a scam.</li>
              <li><b>Photo or PDF.</b> JPEG, PNG, HEIC from iPhone, and PDF, up to 15 MB each. Three W-2s go on one row.</li>
              <li><b>&quot;I don&apos;t have this.&quot;</b> One tap tells you, so you can mark it not needed instead of nagging.</li>
              <li><b>Reminders that know when to stop.</b> Every 3 days, up to 6 times, never after the list is complete. Change the gap or turn them off per client.</li>
            </ul>
          </div>
        </div>
      </section>

      <section id="security" className="mk-sec">
        <div className="mk-wrap">
          <h2>It holds W-2s and photo IDs, so it&apos;s built like it</h2>
          <div className="mk-facts">
            <div><h3>Private links</h3><p>256-bit random links, stored only as a hash. Revoke one and it stops working at once.</p></div>
            <div><h3>Private files</h3><p>Stored in a private bucket, never at a public address. Only you, or the client holding that exact link, can open them.</p></div>
            <div><h3>Your clients only</h3><p>Every request is checked against your account on the server, not just hidden in the interface.</p></div>
            <div><h3>Checked uploads</h3><p>Files are accepted by what they actually contain, not their name. Nothing uploaded is ever run.</p></div>
          </div>
          <p className="mk-note">Still Need collects documents and nothing else. It doesn&apos;t prepare or file returns, and it doesn&apos;t read your clients&apos; files.</p>
        </div>
      </section>

      <section id="pricing" className="mk-sec">
        <div className="mk-wrap mk-price-in">
          <div>
            <h2>One plan, no per-client fees</h2>
            <p>Busy season shouldn&apos;t cost more. Add every client you have.</p>
          </div>
          <div className="mk-price">
            <div className="mk-price-amt">{planLabel()}</div>
            <ul>
              <li>Unlimited clients and uploads</li>
              <li>Email reminders that stop on their own</li>
              <li>Zip download of every client&apos;s files</li>
              <li>Private file storage</li>
            </ul>
            <Link href="/signup" className="mk-btn">Start your {TRIAL_DAYS}-day free trial</Link>
            <p className="mk-small">No card needed to start. Cancel any time. Your files stay downloadable even if you stop paying.</p>
          </div>
        </div>
      </section>

      <section className="mk-sec">
        <div className="mk-wrap">
          <h2>Questions preparers ask</h2>
          <dl className="mk-faq">
            <dt>Do my clients need to download anything or make an account?</dt>
            <dd>No. They open a link in their phone&apos;s browser. No app, no account, no password.</dd>
            <dt>Can I text the link instead of emailing it?</dt>
            <dd>Yes. &quot;Copy text&quot; gives you a ready-made message with the link to paste into your own texting app. Still Need doesn&apos;t send texts itself.</dd>
            <dt>What if a client sends the wrong thing?</dt>
            <dd>Every file opens right in your browser. The client can add another file to any row, and you can mark rows received in person or not needed.</dd>
            <dt>Does Still Need read or check the documents?</dt>
            <dd>No. It collects them and keeps them private. You review them the way you always have.</dd>
            <dt>What happens to my files if I cancel?</dt>
            <dd>You can still log in, open and download everything. You just can&apos;t add clients or send links until you subscribe again. Delete your account and all files any time from Settings.</dd>
          </dl>
        </div>
      </section>

      <section className="mk-sec mk-close">
        <div className="mk-wrap">
          <h2>Send your first link today</h2>
          <p>Setup takes about two minutes. Add one client and see what they see.</p>
          <Link href="/signup" className="mk-btn">Start your free trial</Link>
        </div>
      </section>
    </main>
  );
}
