import Link from "next/link";
import "./marketing.css";

export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mk">
      <header className="mk-top">
        <div className="mk-wrap mk-top-in">
          <Link href="/" className="mk-brand" aria-label="Still Need home">
            <span className="mk-mark" aria-hidden>
              <svg viewBox="0 0 20 20" width="20" height="20"><rect x="1.5" y="1.5" width="17" height="17" rx="2" fill="none" stroke="currentColor" strokeWidth="2" /><path d="M5.5 10.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </span>
            Still Need
          </Link>
          <nav className="mk-nav">
            <Link href="/#how">How it works</Link>
            <Link href="/#security">Security</Link>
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
            <b>Still Need</b>
            <p>Document collection for independent tax preparers.</p>
          </div>
          <nav>
            <Link href="/terms">Terms</Link>
            <Link href="/privacy">Privacy</Link>
            {process.env.SUPPORT_EMAIL && <a href={`mailto:${process.env.SUPPORT_EMAIL}`}>Contact</a>}
          </nav>
        </div>
      </footer>
    </div>
  );
}
