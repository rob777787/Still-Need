import { requirePreparer } from "@/lib/auth";
import { accessFor, billingEnabled, planLabel } from "@/lib/billing";
import { fmtDate } from "@/lib/format";
import { openBillingPortalAction, startCheckoutAction } from "@/app/actions/settings";
import { DeleteAccountForm, PasswordForm, ProfileForm } from "./SettingsForms";

export const dynamic = "force-dynamic";
export const metadata = { title: "Settings" };

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ billing?: string }> }) {
  const p = await requirePreparer();
  const sp = await searchParams;
  const access = accessFor(p);
  return (
    <div style={{ maxWidth: 680 }}>
      <h1>Settings</h1>

      {billingEnabled() && (
        <div className="card" id="billing">
          <h2>Plan</h2>
          {sp.billing === "success" && <div className="notice">Thanks. Your subscription is being set up and shows here within a minute.</div>}
          {access.kind === "trial" && (
            <p>Free trial, {access.daysLeft} day{access.daysLeft === 1 ? "" : "s"} left. After that it&apos;s {planLabel()} for unlimited clients. Cancel any time.</p>
          )}
          {access.kind === "expired" && (
            <p><b>Your trial has ended.</b> Your clients and files are still here and still downloadable. Subscribe for {planLabel()} to add clients, send links and send reminders again.</p>
          )}
          {access.kind === "subscribed" && (
            <p>
              Subscribed{access.status === "past_due" ? ", but the last payment failed. Update your card to keep access." : "."}
              {p.currentPeriodEnd && (p.cancelAtPeriodEnd ? ` Ends ${fmtDate(p.currentPeriodEnd)}.` : ` Renews ${fmtDate(p.currentPeriodEnd)}.`)}
            </p>
          )}
          <div className="row">
            {access.kind !== "subscribed" && (
              <form action={startCheckoutAction}><button className="btn">Subscribe, {planLabel()}</button></form>
            )}
            {p.stripeCustomerId && (
              <form action={openBillingPortalAction}><button className="btn secondary">Manage billing and invoices</button></form>
            )}
          </div>
        </div>
      )}

      <div className="card">
        <h2>Profile</h2>
        <ProfileForm name={p.name} email={p.email} />
      </div>
      <div className="card">
        <h2>Password</h2>
        <PasswordForm />
      </div>
      <div className="card">
        <h2>Delete account</h2>
        <p className="muted">Deletes your account, every client, and every uploaded file for good. Download anything you need first. {billingEnabled() && "Your subscription is cancelled."}</p>
        <DeleteAccountForm />
      </div>
    </div>
  );
}
