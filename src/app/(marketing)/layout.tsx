import Link from "next/link";
import "./marketing.css";
import { Logo } from "@/app/components/Logo";
import { LEGAL } from "./legal";

// Rendered per request so the company name, email and city set on the server always show (they are not present at build time).
export const dynamic = "force-dynamic";

export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mk">
      <header className="mk-top">
        <div className="mk-wrap mk-top-in">
          <Logo />
          <nav className="mk-nav">
            <Link href="/#how">How it works</Link>
            <Link href="/demo">Try it</Link>
            <Link href="/security">Security</Link>
            <Link href="/#pricing">Pricing</Link>
            <Link href="/login">Log in</Link>
            <Link href="/signup" className="mk-btn mk-btn-sm">Start free trial</Link>
          </nav>
        </div>
      </header>
      {children}
      <footer className="mk-foot">
        <div className="mk-wrap mk-foot-in">
          <div>
            <Logo />
            <p>Document collection for independent tax preparers.</p>
            {(LEGAL.founder || LEGAL.city || LEGAL.email) && (
              <p className="mk-who">
                {LEGAL.founder && <>Built and run by {LEGAL.founder}{LEGAL.city ? ` in ${LEGAL.city}` : ""}. </>}
                {!LEGAL.founder && LEGAL.city && <>Based in {LEGAL.city}. </>}
                {LEGAL.email && <>Questions? <a href={`mailto:${LEGAL.email}`}>{LEGAL.email}</a></>}
              </p>
            )}
          </div>
          <nav>
            <Link href="/security">Security</Link>
            <Link href="/security/vendor-sheet">Vendor sheet</Link>
            <Link href="/terms">Terms</Link>
            <Link href="/privacy">Privacy</Link>
            {process.env.SUPPORT_EMAIL && <a href={`mailto:${process.env.SUPPORT_EMAIL}`}>Contact</a>}
          </nav>
        </div>
      </footer>
    </div>
  );
}
