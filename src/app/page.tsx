import Link from "next/link";

export default function Home() {
  return (
    <div className="wrap">
      <div className="hero">
        <p className="brand" style={{ fontSize: "1.3rem" }}>Still <span>Need</span></p>
        <h1>Stop chasing tax documents by hand.</h1>
        <p>
          Add a client, tick the documents they still owe, and send one private link. They snap a photo of each one
          from their phone. No account, no password. You see what&apos;s in and what&apos;s missing, and reminders stop
          once the list is done.
        </p>
        <div className="row">
          <Link className="btn" href="/signup">Sign up</Link>
          <Link className="btn secondary" href="/login">Log in</Link>
        </div>
        <p className="muted" style={{ marginTop: 24, fontSize: ".95rem" }}>
          Still Need only collects documents. It doesn&apos;t prepare or file returns, and it doesn&apos;t read your
          clients&apos; files.
        </p>
      </div>
    </div>
  );
}
