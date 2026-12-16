import Link from "next/link";
import "./marketing.css";
import { Logo } from "@/app/components/Logo";

export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mk">
      <header className="mk-top">
        <div className="mk-wrap mk-top-in">
          <Logo />
          <nav className="mk-nav">
            <Link href="/#how">How it works</Link>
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
            <p>Client content collection for web designers and small studios.</p>
          </div>
          <nav>
            <Link href="/security">Security</Link>
            <Link href="/terms">Terms</Link>
            <Link href="/privacy">Privacy</Link>
            {process.env.SUPPORT_EMAIL && <a href={`mailto:${process.env.SUPPORT_EMAIL}`}>Contact</a>}
          </nav>
        </div>
      </footer>
    </div>
  );
}
