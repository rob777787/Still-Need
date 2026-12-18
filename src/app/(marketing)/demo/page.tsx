import Link from "next/link";
import { TRIAL_DAYS } from "@/lib/billing";
import { DemoPlayground } from "./DemoPlayground";

export const metadata = {
  title: "Try it",
  description: "Play the client on a phone and watch the preparer's folder fill in. No signup, and nothing you pick leaves your browser.",
};

export default function DemoPage() {
  return (
    <main>
      <section className="demo-intro">
        <div className="mk-wrap">
          <h1>Try it as your client.</h1>
          <p className="mk-lede">
            Here&apos;s the page Maria gets when you send her a link, next to what you see. You play Maria: send Dana the documents
            she&apos;s waiting on, and watch Dana&apos;s folder fill in. Use any photo or PDF you have, or tap &ldquo;Use a sample&rdquo;.
          </p>
          <p className="demo-safe">
            <svg width="14" height="16" viewBox="0 0 16 18" aria-hidden><rect x="1.5" y="7.5" width="13" height="9" rx="1.5" fill="none" stroke="currentColor" strokeWidth="1.8" /><path d="M4.5 7.5V5a3.5 3.5 0 0 1 7 0v2.5" fill="none" stroke="currentColor" strokeWidth="1.8" /></svg>
            This is a practice run. Nothing you pick is uploaded or saved. It never leaves your browser.
          </p>
        </div>
      </section>
      <DemoPlayground />
      <section className="mk-sec mk-close">
        <div className="mk-wrap mk-close-in">
          <div>
            <h2>That&apos;s the whole thing.</h2>
            <p>Add your real clients, send real links, and let the reminders do the chasing. {TRIAL_DAYS} days free, no card.</p>
          </div>
          <Link href="/signup" className="mk-btn">Start your free trial</Link>
        </div>
      </section>
    </main>
  );
}
