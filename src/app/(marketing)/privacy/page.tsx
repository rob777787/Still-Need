import { LEGAL } from "../legal";

export const metadata = { title: "Privacy" };

export default function Privacy() {
  return (
    <article className="mk-doc">
      <h1>Privacy</h1>
      <p className="muted">Last updated {LEGAL.updated}</p>
      <p>
        Still Need is run by {LEGAL.name} (&quot;we&quot;). Tax preparers (&quot;you&quot;) use it to collect documents from their
        clients. This page explains what we store, why, and who can see it.
      </p>

      <h2>What we store</h2>
      <ul>
        <li><b>Your account:</b> your name or practice name, email address, and a one-way hash of your password. We never store your password itself.</li>
        <li><b>Your clients:</b> the names, email addresses and mobile numbers you enter, the tax year, and the list of documents you ask for.</li>
        <li><b>Uploaded files:</b> the photos and PDFs your clients upload, with their file names, sizes and upload times.</li>
        <li><b>Activity:</b> when links were sent, when reminders went out, and when a client tapped &quot;I don&apos;t have this&quot;.</li>
        <li><b>Billing:</b> handled by Stripe. We store your Stripe customer ID and subscription status, never your card number.</li>
      </ul>

      <h2>How we use it</h2>
      <p>
        Only to run the service: showing you your clients and files, showing each client their own list, sending the emails you ask
        for and the reminders you have turned on, and billing you. We do not sell data, show ads, or use your clients&apos; documents to
        train any model. Still Need does not read, analyze or extract information from uploaded documents.
      </p>

      <h2>Who can see client files</h2>
      <p>
        Only you, while signed in, and the client holding the private link for that list. Files are kept in private storage with no
        public address. Our staff do not open client files except when you ask us to for support, or when the law requires it.
      </p>

      <h2>Service providers</h2>
      <p>We use a small number of providers to run Still Need, each only for its part of the service:</p>
      <ul>
        <li>Application hosting and database</li>
        <li>File storage (Cloudflare R2 or Amazon S3, private buckets)</li>
        <li>Email delivery (Resend)</li>
        <li>Payments (Stripe)</li>
      </ul>

      <h2>Cookies</h2>
      <p>One cookie keeps you signed in. Your clients get no cookies. We use no tracking or advertising cookies.</p>

      <h2>Keeping and deleting data</h2>
      <p>
        Your data stays until you delete it. You can archive clients, and you can delete your account from Settings, which deletes
        your clients and every stored file right away. Database backups kept by our hosting provider expire on its normal schedule. If you stop paying, your
        data is kept so you can still download it.
      </p>

      <h2>Your responsibilities as a preparer</h2>
      <p>
        You decide what to collect from your clients and you remain responsible for your own obligations about taxpayer information,
        including client consent where it applies. We process client documents on your behalf and only to provide the service.
      </p>

      <h2>Security</h2>
      <p>
        Connections use HTTPS. Client links are long random values stored only as hashes and can be revoked at any time. Files are
        checked by content on upload and never run. Every request for client data is checked against the signed-in account on the
        server. No system is perfectly secure; if we learn of a breach affecting your data we will tell you promptly.
      </p>

      <h2>Contact</h2>
      <p>
        Questions or requests about your data{LEGAL.email ? <>: <a href={`mailto:${LEGAL.email}`}>{LEGAL.email}</a></> : ": use the contact address on this site"}.
      </p>
    </article>
  );
}
