import Link from "next/link";
import { LEGAL } from "../legal";
import { PrintButton } from "./PrintButton";

export const metadata = {
  title: "Security and data handling",
  description: "How Still Need protects the files and text your clients send you: where data is stored, encryption, access controls, retention, and what happens if something goes wrong.",
};

const PROVIDERS: { name: string; role: string; data: string; where: string; assurance: string }[] = [
  { name: "Render", role: "Runs the app and its database", data: "Accounts, client names and contact details, checklists, typed answers, activity log", where: "Oregon, USA", assurance: "SOC 2 Type II and ISO 27001. Database disks encrypted at rest." },
  { name: "Cloudflare R2", role: "Stores uploaded files", data: "Files clients upload (logos, photos, PDFs, design files)", where: "Cloudflare data centers", assurance: "Every object encrypted at rest with AES-256. Private bucket with no public address." },
  { name: "Resend", role: "Sends email", data: "Recipient address and the email text (links and reminders, never attachments)", where: "USA", assurance: "Sent over TLS from a verified stillneed.net domain." },
  { name: "Stripe", role: "Takes subscription payments", data: "Your billing details only. No client data.", where: "USA", assurance: "PCI DSS Level 1. Card numbers never touch Still Need." },
];

export default function Security() {
  return (
    <article className="mk-doc mk-sec-doc">
      <div className="spread no-print-gap">
        <p className="muted" style={{ margin: 0 }}>Last updated {LEGAL.updated}</p>
        <PrintButton />
      </div>
      <h1>Security and data handling</h1>
      <p className="mk-lead">
        Still Need holds what your clients send you for their websites: logos, photos, design files, and the text they type, like About
        pages, prices and contact details. This page explains, in plain terms, how that is stored, who can see it, and what happens if
        something goes wrong. Share or print it for any client who asks how their files are handled.
      </p>

      <div className="sec-summary">
        <h2>The short version</h2>
        <ul>
          <li>Everything travels over HTTPS and is encrypted where it&apos;s stored.</li>
          <li>Uploaded files sit in private storage. There is no public web address for any file.</li>
          <li>Only you, signed in to your account, or the one client holding that list&apos;s private link can reach a file.</li>
          <li>Two-step login is available on every account, and we strongly recommend turning it on.</li>
          <li>You choose how long files are kept, and deleting your account deletes every file.</li>
          <li>We never sell data, show ads, or read, analyze or train anything on your clients&apos; files or answers.</li>
        </ul>
      </div>

      <h2>Where your data lives</h2>
      <p>Still Need is built on established providers, each used only for its part of the service.</p>
      <div className="sec-table">
        <table>
          <thead><tr><th>Provider</th><th>What it does</th><th>Data it holds</th><th>Location</th><th>Security</th></tr></thead>
          <tbody>
            {PROVIDERS.map((p) => (
              <tr key={p.name}><td><b>{p.name}</b></td><td>{p.role}</td><td>{p.data}</td><td>{p.where}</td><td>{p.assurance}</td></tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2>Encryption</h2>
      <ul>
        <li><b>In transit:</b> every page and upload uses HTTPS. The site sends a strict transport security header, so browsers refuse plain HTTP.</li>
        <li><b>At rest:</b> uploaded files are encrypted by Cloudflare R2 (AES-256). The database runs on encrypted disks at Render.</li>
        <li><b>Passwords</b> are stored only as argon2id hashes, a slow one-way scheme built to resist cracking. We can&apos;t see your password.</li>
        <li><b>Two-step login secrets</b> are encrypted before they are stored. Backup codes are stored only as hashes and each works once.</li>
      </ul>

      <h2>Who can get to client information</h2>
      <ul>
        <li><b>You.</b> Every request for a client, file or zip download is checked on the server against the signed-in account. Another Still Need customer gets a &quot;not found&quot; page, even with the exact address.</li>
        <li><b>Your client, for their own list only.</b> Each client gets a private link made from 256 bits of randomness. We store only a fingerprint (hash) of it. The link shows that one client&apos;s list and nothing else. Revoke it and it stops working that second.</li>
        <li><b>Still Need staff:</b> we don&apos;t open client files or read their answers. The only exceptions are when you ask us to for support, or when the law requires it.</li>
      </ul>

      <h2>Sign-in protection</h2>
      <ul>
        <li>Two-step login with any authenticator app (Google Authenticator, 1Password, Authy and others), plus 10 single-use backup codes.</li>
        <li>Login, password reset and upload attempts are rate limited to slow down guessing.</li>
        <li>Session cookies are HTTP-only and secure, and sessions end after 30 days. Changing your password signs out every other session.</li>
        <li>We email you if your account email changes, and you can see recent sign-ins and failed attempts in Settings.</li>
      </ul>

      <h2>Uploads</h2>
      <ul>
        <li>Files are accepted by what they actually contain, not by their name. Images (JPEG, PNG, WebP, GIF, HEIC, SVG), PDF, design files (AI, EPS, PSD), Word, Excel and PowerPoint files and ZIPs are allowed, up to 25 MB each.</li>
        <li>Uploads are stored under random names and are never run or opened on our servers.</li>
        <li>Files open in your browser only through a check that you own them. Only photos and PDFs ever open in a tab. SVG, design and office files are always downloaded instead, so nothing inside them can run on this site.</li>
        <li>Clients are asked not to type passwords or other logins, and Still Need isn&apos;t designed to hold them.</li>
      </ul>

      <h2>Activity log</h2>
      <p>
        Each client&apos;s page records uploads, typed answers, views, downloads, deletions, links and reminders, with who did it and when. Your account
        keeps a log of sign-ins, failed attempts, password changes and two-step changes. Logs never contain file contents, the text of answers, links or passwords.
      </p>

      <h2>Keeping and deleting data</h2>
      <ul>
        <li><b>You choose retention.</b> In Settings you can have files deleted automatically 6, 12, 24, 36 or 60 months after you archive a client.</li>
        <li><b>Delete any file</b> at any time from the client&apos;s page. A client can clear or change their own typed answers while their link works.</li>
        <li><b>Deleting your account</b> deletes every client and every stored file right away. Database backups at our host roll off within days.</li>
        <li><b>If you stop paying,</b> nothing is deleted. You can still sign in and download everything.</li>
      </ul>

      <h2>Backups</h2>
      <p>
        The database can be restored to any point in the recent past (point-in-time recovery at Render). Uploaded files are stored
        redundantly by Cloudflare R2. Still Need isn&apos;t your archive, though: download the files you need to keep for your records.
      </p>

      <h2>If something goes wrong</h2>
      <p>
        If we confirm that someone got unauthorized access to your data, we will tell you by email within 72 hours of confirming it,
        with what happened, what data was involved, and what we&apos;re doing about it. We&apos;ll give you what you need to meet your own
        notification duties to clients and regulators. We keep a written incident response plan, and we review it at least once a year.
      </p>

      <h2>What we don&apos;t have yet</h2>
      <p>
        Still Need is a young, independent company, and we&apos;d rather tell you than have you guess. Our hosting and storage providers hold
        SOC 2 and ISO 27001 certifications, but Still Need itself hasn&apos;t been through its own SOC 2 audit or an outside penetration
        test yet. Both are planned as we grow.
      </p>

      <h2>What you should do on your side</h2>
      <ul>
        <li>Turn on two-step login in <Link href="/settings">Settings</Link>.</li>
        <li>Send each link only to that client, and revoke a link if it was sent to the wrong person.</li>
        <li>Pick a file retention period, so finished projects don&apos;t keep files longer than you need.</li>
        <li>Collect domain, hosting and social media logins some other way, such as a password manager&apos;s sharing feature.</li>
      </ul>

      <h2>Reporting a security problem</h2>
      <p>
        If you think you&apos;ve found a security issue, please tell us right away
        {LEGAL.email ? <> at <a href={`mailto:${LEGAL.email}`}>{LEGAL.email}</a></> : " using the contact address on this site"}.
        We&apos;ll respond quickly, and we won&apos;t take action against anyone who reports in good faith.
      </p>

      <p className="muted" style={{ marginTop: 40 }}>
        See also our <Link href="/privacy">privacy policy</Link> and <Link href="/terms">terms of service</Link>.
      </p>
    </article>
  );
}
