import Link from "next/link";
import "./marketing.css";
import { Logo } from "@/app/components/Logo";
import { LEGAL } from "./legal";

// Rendered per request so the name, email and city set on the server always show (they are not present at build time).
export const dynamic = "force-dynamic";

export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mk">
      <header className="mk-top">
        <div className="wrap">
          <Logo />
          <nav>
            <Link href="/#how" className="opt">How it works</Link>
            <Link href="/#price" className="opt">Price</Link>
            <Link href="/login">Log in</Link>
            <Link href="/signup" className="btn small">Send a job</Link>
          </nav>
        </div>
      </header>
      {children}
      <footer className="mk-foot">
        <div className="wrap spread">
          <div>
            <Logo light />
            {LEGAL.founder && <p>Run by {LEGAL.founder}{LEGAL.city ? ` in ${LEGAL.city}` : ""}.</p>}
            {LEGAL.email && <p>Questions? <a href={`mailto:${LEGAL.email}`}>{LEGAL.email}</a></p>}
          </div>
          <nav><Link href="/terms">Terms</Link><Link href="/privacy">Privacy</Link></nav>
        </div>
      </footer>
    </div>
  );
}
