import { redirect } from "next/navigation";
import { currentPreparer } from "@/lib/auth";
import { Logo, Stamp } from "@/app/components/Logo";
import { TRIAL_DAYS } from "@/lib/billing";

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  if (await currentPreparer()) redirect("/dashboard");
  return (
    <div className="auth">
      <aside className="auth-side">
        <Logo light />
        <div>
          <Stamp big label="Received" />
          <h2 style={{ marginTop: 28 }}>Stop chasing logos.</h2>
          <p>Send each client one private link. They upload files and type answers, and Still Need sends the reminders until everything is in.</p>
        </div>
        <div className="auth-foot">{TRIAL_DAYS} days free, no card needed. Built for web designers.</div>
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
