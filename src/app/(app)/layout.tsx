import type { Metadata } from "next";
import Link from "next/link";
import { requirePreparer } from "@/lib/auth";
import { logoutAction } from "@/app/actions/auth";
import { env } from "@/lib/env";
import { accessFor, fmtSeasonDate } from "@/lib/billing";
import { resendVerificationAction } from "@/app/actions/auth";
import { Logo } from "@/app/components/Logo";
import { NavLinks } from "./NavLinks";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const p = await requirePreparer();
  const access = accessFor(p);
  return (
    <>
      <header className="topbar">
        <div className="wrap">
          <Logo href="/dashboard" light />
          <nav>
            <NavLinks devInbox={env.devInboxEnabled()} email={p.email} />
            <form action={logoutAction} className="inline-form">
              <button className="btn ghost small">Log out</button>
            </form>
            <Link href="/clients/new" className="addbtn">Add client</Link>
          </nav>
        </div>
      </header>
      {!p.emailVerifiedAt && (
        <div className="banner">
          Confirm your email ({p.email}) using the link we sent so Still Need can email clients for you.{" "}
          <form action={resendVerificationAction} className="inline-form"><button className="linkbtn">Send it again</button></form>
        </div>
      )}
      {access.kind === "trial" && access.daysLeft <= 7 && (
        <div className="banner">Free trial: {access.daysLeft} day{access.daysLeft === 1 ? "" : "s"} left. <Link href="/settings#billing">Subscribe</Link></div>
      )}
      {access.kind === "season" && access.daysLeft <= 14 && (
        <div className="banner">Your season pass ends {fmtSeasonDate(access.until)}. <Link href="/settings#billing">See your options</Link></div>
      )}
      {access.kind === "expired" && (
        <div className="banner bad">Your trial or plan has ended. Your files are safe and downloadable. <Link href="/settings#billing">Pick a plan</Link> to add clients and send links.</div>
      )}
      <main className="wrap page">{children}</main>
    </>
  );
}
