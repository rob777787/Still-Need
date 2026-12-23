import { redirect } from "next/navigation";
import { currentPreparer } from "@/lib/auth";
import { Logo } from "@/app/components/Logo";

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  if (await currentPreparer()) redirect("/dashboard");
  return (
    <div className="auth">
      <aside className="auth-side">
        <Logo light />
        <div>
          <h2>You price the job. We write it up.</h2>
          <p>Send your notes, photos and prices. You get back a one-page proposal to forward to your customer.</p>
        </div>
        <div>$50 a proposal. You only pay when it&apos;s ready.</div>
      </aside>
      <main className="auth-main">
        <div className="auth-card">
          <div className="auth-mini"><Logo /></div>
          {children}
        </div>
      </main>
    </div>
  );
}
