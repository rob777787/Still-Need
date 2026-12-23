import { LEGAL } from "../legal";

export const metadata = { title: "Privacy" };

export default function Privacy() {
  return (
    <article className="mk-doc">
      <h1>Privacy</h1>
      <p className="muted">Last updated {LEGAL.updated}</p>
      <h2>What we keep</h2>
      <p>Your name, email, company details and logo. The jobs you send: your customer&apos;s name, the address, your notes, prices and photos. The proposals we write. A record of logins to your account.</p>
      <p>Photos are made smaller on your phone before they&apos;re sent, which also removes the location saved inside them.</p>
      <h2>What we don&apos;t want</h2>
      <p>Social Security numbers, tax forms and medical papers. Please don&apos;t send them.</p>
      <h2>What we use it for</h2>
      <p>To write your proposals, email you about them, and take payment. We don&apos;t sell it, and we don&apos;t use it for ads.</p>
      <h2>Who else handles it</h2>
      <p>Render runs the site and database. Cloudflare stores photos and logos. Resend sends our emails. Stripe takes card payments, and we never see your card number. Anthropic&apos;s Claude may help draft a proposal from your job notes, which a person then checks. We don&apos;t send it your photos, or the customer name and address you type in their own boxes.</p>
      <h2>Who can see a proposal</h2>
      <p>You, us, and anyone who has the link you share. The link is long and can&apos;t be guessed, but anyone it&apos;s forwarded to can open it. Deleting the job turns the link off.</p>
      <h2>How long we keep it</h2>
      <p>Until you delete the job or your account. Deleting removes it from our database and file storage. Backups may hold a copy for a short time after that. Anthropic, Stripe and Resend keep their own records under their own policies.</p>
      <h2>Your choices</h2>
      <p>You can see, change or delete your information in the app.{LEGAL.email && <> For anything else, write to <a href={`mailto:${LEGAL.email}`}>{LEGAL.email}</a>.</>}</p>
    </article>
  );
}
