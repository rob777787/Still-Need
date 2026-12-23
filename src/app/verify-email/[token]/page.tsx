import Link from "next/link";
import { Logo } from "@/app/components/Logo";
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
        <h1>{ok ? "Email confirmed" : "This link doesn't work"}</h1>
        <p className="muted">{ok ? "We'll email you here when a proposal is ready." : "It may have expired or already been used. Log in to send a new one."}</p>
        <Link className="btn" href="/dashboard">Go to your jobs</Link>
      </div>
    </div>
  );
}
