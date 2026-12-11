import type { Metadata } from "next";
import Link from "next/link";
import { requirePreparer } from "@/lib/auth";
import { logoutAction } from "@/app/actions/auth";
import { env } from "@/lib/env";
import { accessFor } from "@/lib/billing";
import { resendVerificationAction } from "@/app/actions/auth";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const p = await requirePreparer();
  const access = accessFor(p);
  return (
    <>
      <header className="topbar">
        <div className="wrap">
          <Link href="/dashboard" className="brand">Still <span>Need</span></Link>
          <nav>
            <Link href="/dashboard">Clients</Link>
            <Link href="/clients/new">Add client</Link>
            {env.devInboxEnabled() && <Link href="/dev/inbox">Dev inbox</Link>}
            <Link href="/settings" title={p.email}>Settings</Link>
            <form action={logoutAction} className="inline-form">
              <button className="btn ghost small">Log out</button>
            </form>
          </nav>
        </div>
      </header>
      {!p.emailVerifiedAt && (
        <div className="banner">
          Confirm your email ({p.email}) using the link we sent so Still Need can email clients for you.{" "}
          <form action={resendVerificationAction} className="inline-form"><button className="linkbtn" style={{ color: "inherit", fontWeight: 700 }}>Send it again</button></form>
        </div>
      )}
      {access.kind === "trial" && access.daysLeft <= 7 && (
        <div className="banner">Free trial: {access.daysLeft} day{access.daysLeft === 1 ? "" : "s"} left. <Link href="/settings#billing">Subscribe</Link></div>
      )}
      {access.kind === "expired" && (
        <div className="banner bad">Your trial has ended. Your files are safe and downloadable. <Link href="/settings#billing">Subscribe</Link> to add clients and send links.</div>
      )}
      <main className="wrap page">{children}</main>
    </>
  );
}
