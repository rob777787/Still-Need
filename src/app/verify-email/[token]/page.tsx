import Link from "next/link";
import { Logo, Stamp } from "@/app/components/Logo";
import { confirmEmail } from "@/lib/verify";

export const dynamic = "force-dynamic";
export const metadata = { title: "Confirm email", robots: { index: false } };

export default async function VerifyEmail({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const ok = await confirmEmail(token);
  return (
    <div className="narrow">
      <p style={{ marginBottom: 24 }}><Logo /></p>
      <div className="card">
        {ok && <div style={{ marginBottom: 18 }}><Stamp label="Confirmed" /></div>}
        <h1>{ok ? "Email confirmed" : "This link doesn't work"}</h1>
        <p className="muted">{ok ? "You're all set. Still Need can now email links and reminders for you." : "It may have expired or already been used. Log in to send a new one."}</p>
        <Link className="btn" href="/dashboard">Go to your clients</Link>
      </div>
    </div>
  );
}
