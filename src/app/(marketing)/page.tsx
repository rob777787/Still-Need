import Link from "next/link";
import { HeroForm } from "./HeroForm";
import { planLabel, seasonEnabled, seasonLabel, TRIAL_DAYS } from "@/lib/billing";
import { nextDeadline } from "@/lib/checklist";
import { Stamp } from "@/app/components/Logo";

export const revalidate = 3600; // keeps the deadline countdown current

const THREAD: { me: boolean; when: string; text: string }[] = [
  { me: true, when: "Feb 3", text: "Hi Maria! To finish your return I still need your 1099-INT and a copy of your ID." },
  { me: true, when: "Feb 12", text: "Hi Maria, just following up on that 1099-INT 🙂" },
  { me: true, when: "Feb 26", text: "Checking in again. We're getting close to the deadline." },
  { me: false, when: "Feb 26", text: "omg sorry!! I'll look for it tonight" },
  { me: true, when: "Mar 18", text: "Maria?" },
];

export default function Home() {
  const deadline = nextDeadline();
  return (
    <main>
      <section className="mk-hero">
        <div className="mk-wrap mk-hero-in">
          <div className="mk-hero-copy">
            <h1>Stop chasing <span className="nobr">W-2s.</span></h1>
            <p className="mk-lede">
              Still Need sends each client one private link. They snap a photo of every form they owe you, right from their
              phone. Reminders go out on their own, and stop the moment the folder is full.
            </p>
            <div className="mk-cta">
              <Link href="/signup" className="mk-btn">Start your free trial</Link>
              <Link href="/demo" className="mk-btn mk-btn-quiet">Try it, no signup</Link>
            </div>
            <p className="mk-fine">{TRIAL_DAYS} days free. No card. Set up in about two minutes.</p>
            <p className="mk-alongside">
              <b>Keep your tax software.</b> Still Need works next to Drake, ProSeries, TaxAct, Lacerte or whatever you file with. It only
              collects the documents they&apos;re waiting on.
            </p>
          </div>
          <HeroForm />
        </div>
        <div className="mk-deadline">
          <div className="mk-wrap">
            <b>{deadline.days} days</b> until {deadline.label}. How many of your clients&apos; W-2s are still sitting in a kitchen drawer?
          </div>
        </div>
      </section>

      <section className="mk-sec mk-compare">
        <div className="mk-wrap">
          <h2>You know how this goes.</h2>
          <div className="mk-compare-in">
            <div className="mk-col">
              <h3>The way it works now</h3>
              <div className="thread">
                {THREAD.map((m, i) => (
                  <div key={i} className={`bubble ${m.me ? "me" : "them"}`}>
                    <p>{m.text}</p>
                    <small>{m.when}</small>
                  </div>
                ))}
              </div>
              <p className="mk-caption">Five texts, six weeks, and you still don&apos;t have the 1099-INT.</p>
            </div>
            <div className="mk-col">
              <h3>With Still Need</h3>
              <ol className="timeline">
                <li><small>Feb 3</small><p>You tap &ldquo;Copy text&rdquo; and paste Maria&apos;s link into a text from your own phone. Ten seconds.</p></li>
                <li><small>Feb 6</small><p>Still Need emails her a friendly reminder. You don&apos;t lift a finger.</p></li>
                <li className="hit"><small>Feb 7</small><p>She photographs her 1099-INT from the couch.</p><Stamp date="FEB 7, 2027" /></li>
                <li className="hit"><small>Feb 7</small><p>Then her driver&apos;s license.</p><Stamp date="FEB 7, 2027" /></li>
                <li><small>Feb 7</small><p>Her folder is complete, so the reminders stop. You get one email saying so.</p></li>
              </ol>
              <p className="mk-caption">One link, four days, nothing to chase. <Link href="/demo"><b>Try it yourself</b></Link></p>
            </div>
          </div>
          <p className="mk-why">
            <b>Why a text from you, then email from us?</b> Clients answer texts from a number they know, so the first link comes from
            your phone. The follow-ups are email, so they keep going on their own without you remembering, and stop the moment the
            folder is full. You can also email the first link straight from Still Need.
          </p>
        </div>
      </section>

      <section id="how" className="mk-sec">
        <div className="mk-wrap">
          <h2>Three steps. Then you&apos;re done chasing.</h2>
          <ol className="mk-steps">
            <li>
              <h3>Tick what&apos;s missing</h3>
              <p>Start from the list you&apos;d write anyway: W-2, 1099s, 1098, 1095, childcare, last year&apos;s return, photo ID. Untick what doesn&apos;t apply and add anything unusual.</p>
            </li>
            <li>
              <h3>Send one link</h3>
              <p>Email it from Still Need, or copy a ready-written text into your own phone. The link opens that one client&apos;s list and nothing else.</p>
            </li>
            <li>
              <h3>Watch it get stamped</h3>
              <p>Every upload lands on the right line and gets stamped received. Your client list shows who&apos;s waiting and who&apos;s overdue. Download any client&apos;s folder as one zip.</p>
            </li>
          </ol>
        </div>
      </section>

      <section className="mk-sec mk-split">
        <div className="mk-wrap mk-split-in">
          <div className="mk-phone" aria-hidden>
            <div className="mk-phone-screen">
              <div className="ph-letter"><small>Document request from</small><b>Dana Reyes, EA</b></div>
              <div className="ph-body">
                <div className="ph-hi">Hi Maria</div>
                <div className="ph-from">Dana still needs these for your 2026 taxes.</div>
                <div className="ph-item done"><b>W-2</b><Stamp date="FEB 3, 2027" /></div>
                <div className="ph-item"><b>1099-INT</b>
                  <div className="ph-btns"><span>Take photo</span><span className="alt">Upload file</span></div>
                </div>
                <div className="ph-item"><b>Photo ID</b>
                  <div className="ph-btns"><span>Take photo</span><span className="alt">Upload file</span></div>
                </div>
              </div>
            </div>
          </div>
          <div>
            <h2>Made for the client who never answers email</h2>
            <ul className="mk-list">
              <li><b>Nothing to download, nothing to log into.</b> The link opens in their phone&apos;s browser. Your name sits at the top, so it doesn&apos;t look like a scam.</li>
              <li><b>Big buttons, one page.</b> Take a photo or pick a file. iPhone photos, PDFs and screenshots all work, up to 15 MB each. Three W-2s go on one line.</li>
              <li><b>&quot;I don&apos;t have this.&quot;</b> One tap tells you, so you can mark it not needed instead of asking again.</li>
              <li><b>Reminders that know when to quit.</b> Every 3 days, at most 6 times, never once the list is done. Change the timing or turn them off for any client.</li>
            </ul>
          </div>
        </div>
      </section>

      <section id="security" className="mk-sec">
        <div className="mk-wrap">
          <h2>It holds W-2s and driver&apos;s licenses. It&apos;s built like it.</h2>
          <div className="mk-facts">
            <div><h3>Unguessable links</h3><p>Each link is 256 bits of randomness, stored only as a fingerprint. Revoke it and it stops working that second.</p></div>
            <div><h3>Locked-up files</h3><p>Files sit in private storage with no public address. Only you, or the client holding that exact link, can open them.</p></div>
            <div><h3>Your clients only</h3><p>Every request is checked against your account on the server, so nobody else can see your list, even by guessing.</p></div>
            <div><h3>Two-step login</h3><p>Turn on a code from your phone, which the FTC Safeguards Rule expects for systems holding client tax data.</p></div>
          </div>
          <p className="mk-note">
            Still Need collects documents and nothing else. It doesn&apos;t prepare or file returns, and it never reads your clients&apos; files.{" "}
            <Link href="/security"><b>Read the full security details</b></Link>, or print the <Link href="/security/vendor-sheet"><b>one-page vendor sheet</b></Link> for your security plan.
          </p>
        </div>
      </section>

      <section id="pricing" className="mk-sec mk-pricing">
        <div className="mk-wrap mk-price-in">
          <div>
            <h2>One price, however busy you get</h2>
            <p className="mk-big">No per-client fees, no per-upload fees, no setup fee. Add every client you have in March and the bill stays the same.</p>
            <p>If Still Need saves you one hour of chasing a month, it has paid for itself.</p>
          </div>
          <div className="mk-price">
            <div className="mk-price-amt">{planLabel()}</div>
            {seasonEnabled() && (
              <div className="mk-season">
                <b>or {seasonLabel()}</b>
                <span>One payment covers you through April 30. It doesn&apos;t renew, so there&apos;s nothing to cancel.</span>
              </div>
            )}
            <ul>
              <li>Unlimited clients and uploads</li>
              <li>Automatic email reminders</li>
              <li>Zip download of any client&apos;s folder</li>
              <li>Private file storage and two-step login</li>
            </ul>
            <Link href="/signup" className="mk-btn">Start your {TRIAL_DAYS}-day free trial</Link>
            <p className="mk-small">No card to start. Cancel any time. If you stop paying, your files stay downloadable.</p>
          </div>
        </div>
      </section>

      <section className="mk-sec">
        <div className="mk-wrap">
          <h2>Questions preparers ask</h2>
          <dl className="mk-faq">
            <dt>Do my clients need an app or an account?</dt>
            <dd>No. They open a link in their phone&apos;s browser and tap a button. No app, no account, no password to forget.</dd>
            <dt>Can I text the link instead of emailing it?</dt>
            <dd>Yes. &quot;Copy text&quot; gives you a ready-written message with the link to paste into your own texting app. Still Need doesn&apos;t send texts itself.</dd>
            <dt>My clients are older. Will they manage?</dt>
            <dd>The page is one screen with big buttons and plain words: take a photo, or upload a file. If they can text a picture to their grandkids, they can do this.</dd>
            <dt>What if a client sends the wrong thing?</dt>
            <dd>Every file opens right in your browser. They can add another file to any line, and you can mark a line received in person or not needed.</dd>
            <dt>Does Still Need read the documents?</dt>
            <dd>No. It collects them and keeps them private. You review them the way you always have.</dd>
            <dt>What happens to my files if I cancel?</dt>
            <dd>You can still log in and download everything. You just can&apos;t add clients or send links until you subscribe again. You can delete your account and every file any time from Settings.</dd>
          </dl>
        </div>
      </section>

      <section className="mk-sec mk-close">
        <div className="mk-wrap mk-close-in">
          <div>
            <h2>{deadline.days} days until {deadline.label}.</h2>
            <p>Send your first link tonight. Add one client, and see exactly what they see.</p>
          </div>
          <Link href="/signup" className="mk-btn">Start your free trial</Link>
        </div>
      </section>
    </main>
  );
}
