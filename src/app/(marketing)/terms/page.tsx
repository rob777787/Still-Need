import Link from "next/link";
import { LEGAL } from "../legal";
import { planLabel, seasonEnabled, seasonLabel, TRIAL_DAYS } from "@/lib/billing";

export const metadata = { title: "Terms" };

export default function Terms() {
  return (
    <article className="mk-doc">
      <h1>Terms of service</h1>
      <p className="muted">Last updated {LEGAL.updated}</p>
      <p>These terms are between you and {LEGAL.name}. By creating an account you agree to them.</p>

      <h2>The service</h2>
      <p>
        Still Need lets tax professionals request documents from their clients through private links and receive uploaded files.
        It does not prepare, review or file tax returns, give tax advice, or check that documents are correct or complete.
      </p>

      <h2>Your account</h2>
      <p>
        One account is for one person. Keep your password private; you are responsible for activity in your account. Tell us right
        away if you think someone else has accessed it.
      </p>

      <h2>Your clients and their documents</h2>
      <p>
        You own your data and your clients&apos; documents. You give us permission to store and process them only to provide the
        service. You confirm you have the right to collect these documents from your clients and that you will meet your own legal
        and professional obligations about taxpayer information. Don&apos;t share a client&apos;s link with anyone other than that client.
      </p>

      <h2>How we protect your data</h2>
      <p>
        We act as your service provider for your clients&apos; information. We will use it only to provide Still Need to you, keep it
        confidential, protect it with the safeguards described on our <Link href="/security">Security and data handling</Link> page,
        require the same of the providers we rely on, and tell you within 72 hours of confirming any unauthorized access to it. We will
        not sell it or use it for any other purpose.
      </p>

      <h2>Acceptable use</h2>
      <p>
        Don&apos;t use Still Need to collect documents without the person&apos;s knowledge, to store anything unlawful, to send
        unwanted email, or to probe, overload or break the service.
      </p>

      <h2>Trial, payment and cancellation</h2>
      <p>
        New accounts get a {TRIAL_DAYS}-day free trial with no card required. After that the service costs {planLabel()}, billed
        in advance through Stripe, plus any applicable taxes. You can cancel any time from Settings; you keep access until the end of
        the paid period, and we don&apos;t give refunds for partial months. If payment stops, you can still sign in and download your
        files, but you can&apos;t add clients, send links or send reminders. We will give at least 30 days&apos; notice before changing
        the price.
      </p>
      {seasonEnabled() && (
        <p>
          You can instead buy a season pass for {seasonLabel().replace(/ for the season$/, "")}, a single payment that gives full access until
          April 30 at 11:59 PM Pacific time of the tax season it was bought for. It does not renew and is not refunded for unused time.
          When it ends, the same rules as a stopped payment apply: your files stay downloadable.
        </p>
      )}

      <h2>Ending your account</h2>
      <p>
        You can delete your account at any time from Settings, which deletes your data. We may suspend or close accounts that break
        these terms. Unless the breach is serious, we will tell you first and give you at least 30 days to download your files. If we
        ever shut Still Need down, we will give you at least 60 days&apos; notice to download everything.
      </p>

      <h2>Availability</h2>
      <p>
        We work to keep Still Need running and your files safe, but the service is provided &quot;as is&quot; without warranties of
        any kind. Keep your own copies of documents you need for your work.
      </p>

      <h2>Limitation of liability</h2>
      <p>
        To the extent the law allows, we are not liable for indirect or consequential losses, and our total liability for any claim
        is limited to the amount you paid us in the 12 months before it.
      </p>

      <h2>Changes</h2>
      <p>We may update these terms. If a change is significant we will email you before it takes effect.</p>

      <h2>Contact</h2>
      <p>{LEGAL.email ? <a href={`mailto:${LEGAL.email}`}>{LEGAL.email}</a> : "Use the contact address on this site."}</p>
    </article>
  );
}
