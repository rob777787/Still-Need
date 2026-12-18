import Link from "next/link";
import { LEGAL } from "../../legal";
import { PrintButton } from "../PrintButton";

export const metadata = {
  title: "Vendor sheet for your security plan",
  description: "A one-page summary of how Still Need handles client data, for the service provider section of your written information security plan.",
};

const ROWS: [string, React.ReactNode][] = [
  ["Service", "Still Need (stillneed.net). Collects tax documents from a preparer's clients through private links. Does not prepare, file or read returns."],
  ["Customer information held", "Client names, email addresses and mobile numbers entered by the preparer; the documents clients upload (photos and PDFs, which can include SSNs and ID numbers); an activity log."],
  ["Where it is stored", "App and database: Render (Oregon, USA; SOC 2 Type II, ISO 27001). Files: Cloudflare R2, private bucket. Email: Resend. Payments: Stripe (no client data)."],
  ["Encryption", "HTTPS everywhere with HSTS. Files encrypted at rest (AES-256). Database on encrypted disks. Passwords hashed with argon2id."],
  ["Access control", "Each preparer sees only their own clients, checked on the server for every request. Each client link is 256-bit random, stored only as a hash, and revocable. Still Need staff do not open client files except at the preparer's request or when the law requires it."],
  ["Multi-factor authentication", "Authenticator-app codes with single-use backup codes, available on every account."],
  ["Monitoring", "Per-client activity log (uploads, views, downloads, deletions, links, reminders) and account log (sign-ins, failed attempts, password and two-step changes). Logs never contain file contents."],
  ["Retention and disposal", "Preparer chooses automatic deletion 6 to 60 months after archiving a client. Any file can be deleted at any time. Deleting the account deletes every file immediately; host backups roll off within days."],
  ["Incident notification", "Email to the preparer within 72 hours of confirming unauthorized access, with what happened, what data was involved, and what is being done."],
  ["Not yet in place", "Still Need has not had its own SOC 2 audit or outside penetration test. Its hosting and storage providers hold SOC 2 and ISO 27001."],
];

export default function VendorSheet() {
  return (
    <article className="mk-doc vendor">
      <div className="spread no-print">
        <Link href="/security" className="muted">← Full security details</Link>
        <PrintButton />
      </div>
      <h1>Service provider summary: Still Need</h1>
      <p className="muted vendor-sub">
        For the service provider section of your written information security plan (WISP) under the FTC Safeguards Rule. Current as of {LEGAL.updated}.
      </p>
      <table className="vendor-table">
        <tbody>
          <tr>
            <th>Provider</th>
            <td>
              {LEGAL.name}
              {LEGAL.city ? `, ${LEGAL.city}` : ""}
              {LEGAL.email && <> · <a href={`mailto:${LEGAL.email}`}>{LEGAL.email}</a></>}
            </td>
          </tr>
          {ROWS.map(([k, v]) => (
            <tr key={k}><th>{k}</th><td>{v}</td></tr>
          ))}
        </tbody>
      </table>
      <div className="vendor-review">
        <div><span>Reviewed by</span></div>
        <div><span>Date reviewed</span></div>
        <div><span>Next review</span></div>
      </div>
      <p className="muted vendor-foot">Full details: stillneed.net/security</p>
    </article>
  );
}
