import Link from "next/link";
import { HeroForm } from "./HeroForm";
import { planLabel, TRIAL_DAYS } from "@/lib/billing";
import { Stamp } from "@/app/components/Logo";

const THREAD: { me: boolean; when: string; text: string }[] = [
  { me: true, when: "Feb 3", text: "Hi Rosa! To start on the new site I just need your logo, a few photos of the bakery, and some lines for the About page." },
  { me: true, when: "Feb 10", text: "Hey Rosa, just checking in on the logo and photos 🙂" },
  { me: false, when: "Feb 11", text: "so sorry!! will send it all this weekend" },
  { me: true, when: "Feb 24", text: "Hi! Any luck with the About text? We're meant to launch next month." },
  { me: false, when: "Mar 9", text: "here's the logo, got it off our facebook lol" },
];

export default function Home() {
  return (
    <main>
      <section className="mk-hero">
        <div className="mk-wrap mk-hero-in">
          <div className="mk-hero-copy">
            <h1>Stop chasing logos.</h1>
            <p className="mk-lede">
              Still Need sends each client one private link for their website project. They upload their logo and photos, and
              type their About text and opening hours, right from their phone. Reminders go out on their own, and stop the
              moment the folder is full.
            </p>
            <div className="mk-cta">
              <Link href="/signup" className="mk-btn">Start your free trial</Link>
              <a href="#how" className="mk-btn mk-btn-quiet">See how it works</a>
            </div>
            <p className="mk-fine">{TRIAL_DAYS} days free. No card. Set up in about two minutes.</p>
          </div>
          <HeroForm />
        </div>
        <div className="mk-deadline">
          <div className="mk-wrap">
            Most website projects don&apos;t run late because of the design. <b>They run late waiting on the client&apos;s content.</b>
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
              <p className="mk-caption">Five weeks, and all you have is a blurry logo from Facebook.</p>
            </div>
            <div className="mk-col">
              <h3>With Still Need</h3>
              <ol className="timeline">
                <li><small>Feb 3</small><p>You send Rosa her link. It takes ten seconds.</p></li>
                <li><small>Feb 6</small><p>Still Need sends her a friendly reminder. You don&apos;t lift a finger.</p></li>
                <li className="hit"><small>Feb 7</small><p>She uploads the real logo files her old designer gave her.</p><Stamp date="FEB 7, 2027" /></li>
                <li className="hit"><small>Feb 7</small><p>Then types her About text and opening hours on her phone.</p><Stamp date="FEB 7, 2027" /></li>
                <li><small>Feb 8</small><p>Her folder is complete, so the reminders stop. You get one email saying so.</p></li>
              </ol>
              <p className="mk-caption">One link, five days, and you can start building.</p>
            </div>
          </div>
        </div>
      </section>

      <section id="how" className="mk-sec">
        <div className="mk-wrap">
          <h2>Three steps. Then you&apos;re done chasing.</h2>
          <ol className="mk-steps">
            <li>
              <h3>Tick what you need</h3>
              <p>Start from the list you&apos;d write anyway: logo, brand colors, About text, services and prices, photos, a headshot, reviews, contact details and hours. Add anything unusual.</p>
            </li>
            <li>
              <h3>Send one link</h3>
              <p>Email it from Still Need, or copy a ready-written text into your own phone. The link opens that one client&apos;s list and nothing else.</p>
            </li>
            <li>
              <h3>Watch it get stamped</h3>
              <p>Files land on the right line, and typed answers arrive ready to paste into the site. Your client list shows who&apos;s late. Download any client&apos;s folder as one zip, with all their text in one file.</p>
            </li>
          </ol>
        </div>
      </section>

      <section className="mk-sec mk-split">
        <div className="mk-wrap mk-split-in">
          <div className="mk-phone" aria-hidden>
            <div className="mk-phone-screen">
              <div className="ph-letter"><small>A request from</small><b>Northside Studio</b></div>
              <div className="ph-body">
                <div className="ph-hi">Hi Rosa</div>
                <div className="ph-from">Sam needs these for Rosa&apos;s Bakery website.</div>
                <div className="ph-item done"><b>Logo files</b><Stamp date="FEB 7, 2027" /></div>
                <div className="ph-item"><b>About us text</b>
                  <div className="ph-text">We opened on Main Street in 2009 with one oven and my grandmother&apos;s recipes<i /></div>
                  <div className="ph-btns one"><span>Save answer</span></div>
                </div>
                <div className="ph-item"><b>Photos of the bakery</b>
                  <div className="ph-btns"><span>Take photo</span><span className="alt">Upload file</span></div>
                </div>
              </div>
            </div>
          </div>
          <div>
            <h2>Made for the client who never answers email</h2>
            <ul className="mk-list">
              <li><b>Nothing to download, nothing to log into.</b> The link opens in their phone&apos;s browser. Your name sits at the top, so it doesn&apos;t look like a scam.</li>
              <li><b>Files and words in one place.</b> Logos, photos, PDFs, SVG, AI, EPS, PSD and ZIP files up to 25 MB each, and a box to type the About text instead of a long email thread.</li>
              <li><b>&quot;I don&apos;t have this.&quot;</b> One tap tells you, so you can mark it not needed instead of asking again.</li>
              <li><b>Reminders that know when to quit.</b> Every 3 days, at most 6 times, never once the list is done. Change the timing or turn them off for any client.</li>
            </ul>
          </div>
        </div>
      </section>

      <section id="security" className="mk-sec">
        <div className="mk-wrap">
          <h2>Your clients&apos; files stay private.</h2>
          <div className="mk-facts">
            <div><h3>Unguessable links</h3><p>Each link is 256 bits of randomness, stored only as a fingerprint. Revoke it and it stops working that second.</p></div>
            <div><h3>Locked-up files</h3><p>Files sit in private, encrypted storage with no public address. Only you, or the client holding that exact link, can open them.</p></div>
            <div><h3>Your clients only</h3><p>Every request is checked against your account on the server, so nobody else can see your list, even by guessing.</p></div>
            <div><h3>Two-step login</h3><p>Turn on a code from your phone, so a leaked password isn&apos;t enough to get into your account.</p></div>
          </div>
          <p className="mk-note">
            Still Need collects website content and nothing else. It isn&apos;t a place for passwords or logins, and the client page says so.{" "}
            <Link href="/security"><b>Read the full security details</b></Link>, ready to share with a client who asks.
          </p>
        </div>
      </section>

      <section id="pricing" className="mk-sec mk-pricing">
        <div className="mk-wrap mk-price-in">
          <div>
            <h2>One price, however busy you get</h2>
            <p className="mk-big">No per-client fees, no per-upload fees, no setup fee. Add every project you have on and the bill stays the same.</p>
            <p>If Still Need gets one site live a week sooner, it has paid for itself.</p>
          </div>
          <div className="mk-price">
            <div className="mk-price-amt">{planLabel()}</div>
            <ul>
              <li>Unlimited clients and uploads</li>
              <li>Automatic email reminders</li>
              <li>Typed answers, ready to copy</li>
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
          <h2>Questions designers ask</h2>
          <dl className="mk-faq">
            <dt>Do my clients need an app or an account?</dt>
            <dd>No. They open a link in their browser and tap a button. No app, no account, no password to forget. It works the same on a phone or a laptop.</dd>
            <dt>Can I text the link instead of emailing it?</dt>
            <dd>Yes. &quot;Copy text&quot; gives you a ready-written message with the link to paste into your own texting app. Still Need doesn&apos;t send texts itself.</dd>
            <dt>Can clients type things instead of sending a document?</dt>
            <dd>Yes. Lines like About text, brand colors, services and prices, and opening hours give the client a box to write in. You get the words ready to copy, and the zip puts all their answers in one text file.</dd>
            <dt>What about big files and videos?</dt>
            <dd>Each file can be up to 25 MB, and a line can take as many files as they like. For a video or a huge photo shoot, add a typed line asking for a Dropbox or Google Drive link.</dd>
            <dt>Can I collect logins, like their domain or hosting account?</dt>
            <dd>Please don&apos;t. Still Need isn&apos;t a password manager, and the client page asks people not to type passwords. Use a password manager&apos;s sharing feature for those.</dd>
            <dt>What happens to my files if I cancel?</dt>
            <dd>You can still log in and download everything. You just can&apos;t add clients or send links until you subscribe again. You can delete your account and every file any time from Settings.</dd>
          </dl>
        </div>
      </section>

      <section className="mk-sec mk-close">
        <div className="mk-wrap mk-close-in">
          <div>
            <h2>Your next launch is waiting on someone&apos;s logo.</h2>
            <p>Send your first link today. Add one client, and see exactly what they see.</p>
          </div>
          <Link href="/signup" className="mk-btn">Start your free trial</Link>
        </div>
      </section>
    </main>
  );
}
