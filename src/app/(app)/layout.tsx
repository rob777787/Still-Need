import Link from "next/link";
import { requirePreparer } from "@/lib/auth";
import { logoutAction } from "@/app/actions/auth";
import { env } from "@/lib/env";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const p = await requirePreparer();
  return (
    <>
      <header className="topbar">
        <div className="wrap">
          <Link href="/dashboard" className="brand">Still <span>Need</span></Link>
          <nav>
            <Link href="/dashboard">Clients</Link>
            <Link href="/clients/new">Add client</Link>
            {env.devInboxEnabled() && <Link href="/dev/inbox">Dev inbox</Link>}
            <span className="muted hide-sm" title={p.email}>{p.name}</span>
            <form action={logoutAction} className="inline-form">
              <button className="btn ghost small">Log out</button>
            </form>
          </nav>
        </div>
      </header>
      <main className="wrap page">{children}</main>
    </>
  );
}
