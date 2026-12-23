import type { Metadata } from "next";
import { isOwner, requirePreparer } from "@/lib/auth";
import { logoutAction, resendVerificationAction } from "@/app/actions/auth";
import { env } from "@/lib/env";
import { Logo } from "@/app/components/Logo";
import { NavLinks } from "./NavLinks";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const p = await requirePreparer();
  return (
    <>
      <header className="topbar">
        <div className="wrap">
          <Logo href="/dashboard" light />
          <nav>
            <NavLinks devInbox={env.devInboxEnabled()} owner={isOwner(p)} />
            <form action={logoutAction} className="inline-form"><button className="linkbtn">Log out</button></form>
          </nav>
        </div>
      </header>
      {!p.emailVerifiedAt && (
        <div className="banner">
          Confirm your email with the link we sent to {p.email}. That&apos;s where we tell you a proposal is ready.{" "}
          <form action={resendVerificationAction} className="inline-form"><button className="linkbtn">Send it again</button></form>
        </div>
      )}
      <main className="wrap page">{children}</main>
    </>
  );
}
