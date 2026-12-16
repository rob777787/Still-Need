import Link from "next/link";
import { LEGAL } from "../legal";

export const metadata = { title: "Privacy policy" };

export default function Privacy() {
  const contact = LEGAL.email ? <a href={`mailto:${LEGAL.email}`}>{LEGAL.email}</a> : "the contact address on this site";
  return (
    <article className="mk-doc">
      <h1>Privacy policy</h1>
      <p className="muted">Last updated {LEGAL.updated}</p>
      <p>
        Still Need is run by {LEGAL.name} (&quot;we&quot;). Web designers and studios (&quot;you&quot;) use it to collect website content, such as
        logos, photos and text, from their clients. This page explains what we store, why, who can see it, and how long we keep it. For the technical details, see{" "}
        <Link href="/security">Security and data handling</Link>.
      </p>

      <h2>Our role</h2>
      <p>
        For your clients&apos; information, we are your service provider. We store and process it only on your instructions and only to
        run Still Need for you. Your clients&apos; files and answers belong to you and your clients, not to us.
      </p>

      <h2>What we store</h2>
      <ul>
        <li><b>Your account:</b> your name or practice name, email address, a one-way hash of your password, and your two-step login settings.</li>
        <li><b>Your clients:</b> the names, email addresses and mobile numbers you enter, the project name and date, and the list of things you ask for.</li>
        <li><b>Uploaded files:</b> the files your clients upload, with their file names, sizes and upload times.</li>
        <li><b>Typed answers:</b> the text your clients type on their page, such as About text, prices or opening hours, and when they saved it.</li>
        <li><b>Activity:</b> sign-ins, links sent, reminders, uploads, answers, file views and downloads, so you can see what happened and when.</li>
        <li><b>Technical data:</b> IP addresses, used briefly to limit repeated attempts and stop abuse.</li>
        <li><b>Billing:</b> handled by Stripe. We store your Stripe customer ID and subscription status, never your card number.</li>
      </ul>

      <h2>How we use it</h2>
      <p>
        Only to run the service: showing you your clients and files, showing each client their own list, sending the emails you ask
        for and the reminders you turn on, keeping accounts secure, and billing you. We do not sell or rent data, show ads, or share
        it for marketing. Still Need does not read, analyze or extract information from uploaded files or answers, and we don&apos;t use
        them to train any AI model.
      </p>

      <h2>Who can see client files</h2>
      <p>
        Only you, while signed in, and the client holding the private link for that list. Files are kept in private storage with no
        public address. Our staff do not open client files, except when you ask us to for support or when the law requires it.
      </p>

      <h2>Service providers</h2>
      <p>We use these providers, each only for its part of the service and under its own security and confidentiality commitments:</p>
      <ul>
        <li><b>Render</b> (USA): application hosting and database.</li>
        <li><b>Cloudflare R2</b>: private, encrypted storage for uploaded files.</li>
        <li><b>Resend</b> (USA): delivery of the emails Still Need sends.</li>
        <li><b>Stripe</b> (USA): subscription payments from Still Need customers.</li>
      </ul>
      <p>We&apos;ll update this list before we add a provider that handles your clients&apos; information.</p>

      <h2>Cookies</h2>
      <p>One cookie keeps you signed in, and a short-lived one is used during two-step login. Your clients get no cookies. We use no tracking or advertising cookies.</p>

      <h2>How long we keep data</h2>
      <ul>
        <li>Your data stays until you delete it, or until the automatic file deletion you choose in Settings removes it.</li>
        <li>Deleting a file, or your whole account, removes it from storage right away. Database backups at our host roll off within days.</li>
        <li>If you stop paying, nothing is deleted, so you can still download your files.</li>
        <li>If an account is closed and unused for 12 months, we may delete it after emailing you at least 30 days ahead.</li>
      </ul>

      <h2>If there&apos;s a breach</h2>
      <p>
        If we confirm that someone got unauthorized access to your data, we will email you within 72 hours of confirming it and give
        you what you need to meet your own duties to notify clients and regulators.
      </p>

      <h2>Your responsibilities</h2>
      <p>
        You decide what to collect from your clients, and you remain responsible for your own obligations to them, including having
        the right to use what they send you. Please don&apos;t ask clients to send passwords, payment card numbers, government ID
        numbers or other sensitive personal information through Still Need. It isn&apos;t designed for that.
      </p>

      <h2>Requests from you or your clients</h2>
      <p>
        You can see, download, correct or delete your data yourself in Still Need. If one of your clients asks us about their
        information, we&apos;ll refer them to you, because you control it. For anything else, contact {contact}.
      </p>

      <h2>Children</h2>
      <p>Still Need is for businesses and freelancers. Accounts are not for anyone under 18.</p>

      <h2>Changes</h2>
      <p>If we make a significant change to this policy, we&apos;ll email you before it takes effect.</p>

      <h2>Contact</h2>
      <p>Questions or requests about your data: {contact}.</p>
    </article>
  );
}
