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
          <h2 style={{ marginTop: 28 }}>Stop chasing <span className="nobr">W-2s.</span></h2>
          <p>Send each client one private link. They photograph what they owe you, and Still Need sends the reminders until every document is in.</p>
        </div>
        <div className="auth-foot">{TRIAL_DAYS} days free, no card needed. Built for independent tax preparers.</div>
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
