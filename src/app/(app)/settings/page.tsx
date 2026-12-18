import { requirePreparer } from "@/lib/auth";
import { accessFor, billingEnabled, fmtSeasonDate, planLabel, seasonEnd, seasonLabel, seasonOnSale } from "@/lib/billing";
import { fmtDate } from "@/lib/format";
import { beginTwoStepAction, openBillingPortalAction, startCheckoutAction, startSeasonCheckoutAction } from "@/app/actions/settings";
import { db } from "@/lib/db";
import { ACTIVITY_TEXT } from "@/lib/activity";
import { fmtDateTime } from "@/lib/format";
import { DeleteAccountForm, DisableTwoStepForm, PasswordForm, PreferencesForm, ProfileForm } from "./SettingsForms";

export const dynamic = "force-dynamic";
export const metadata = { title: "Settings" };

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ billing?: string }> }) {
  const p = await requirePreparer();
  const sp = await searchParams;
  const access = accessFor(p);
  const sellSeason = seasonOnSale() && access.kind !== "subscribed" && access.kind !== "season";
  const seasonUntil = fmtSeasonDate(seasonEnd());
  const security = await db.activityEvent.findMany({
    where: { preparerId: p.id, clientId: null },
    orderBy: { createdAt: "desc" },
    take: 15,
  });
  const backupLeft = p.totpEnabledAt ? await db.backupCode.count({ where: { preparerId: p.id, usedAt: null } }) : 0;
  return (
    <div style={{ maxWidth: 680 }}>
      <h1>Settings</h1>

      {billingEnabled() && (
        <div className="card" id="billing">
          <h2>Plan</h2>
          {sp.billing === "success" && <div className="notice">Thanks. Your subscription is being set up and shows here within a minute.</div>}
          {sp.billing === "season" && access.kind !== "season" && <div className="notice">Thanks. Your season pass is being set up and shows here within a minute.</div>}
          {access.kind === "trial" && (
            <p>Free trial, {access.daysLeft} day{access.daysLeft === 1 ? "" : "s"} left. After that it&apos;s {planLabel()}{sellSeason ? `, or ${seasonLabel()}` : ""}, for unlimited clients.</p>
          )}
          {access.kind === "expired" && (
            <p><b>Your trial has ended.</b> Your clients and files are still here and still downloadable. Subscribe for {planLabel()} to add clients, send links and send reminders again.</p>
          )}
          {access.kind === "season" && (
            <p data-testid="season-active">
              <b>Season pass, paid.</b> Full access through {fmtSeasonDate(access.until)}. It doesn&apos;t renew on its own. After that your files stay downloadable,
              and you can buy next season&apos;s pass or go monthly.
            </p>
          )}
          {access.kind === "subscribed" && (
            <p>
              Subscribed{access.status === "past_due" ? ", but the last payment failed. Update your card to keep access." : "."}
              {p.currentPeriodEnd && (p.cancelAtPeriodEnd ? ` Ends ${fmtDate(p.currentPeriodEnd)}.` : ` Renews ${fmtDate(p.currentPeriodEnd)}.`)}
            </p>
          )}
          {sellSeason && (
            <div className="plans">
              <div className="plan">
                <b>{seasonLabel()}</b>
                <span>One payment covers you through {seasonUntil}. No renewal to remember.</span>
                <form action={startSeasonCheckoutAction}><button className="btn">Pay for the season</button></form>
              </div>
              <div className="plan">
                <b>{planLabel()}</b>
                <span>Month to month. Cancel any time.</span>
                <form action={startCheckoutAction}><button className="btn secondary">Subscribe monthly</button></form>
              </div>
            </div>
          )}
          <div className="row">
            {access.kind !== "subscribed" && access.kind !== "season" && !sellSeason && (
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
      <div className="card" id="two-step">
        <h2>Two-step login</h2>
        {p.totpEnabledAt ? (
          <>
            <p><span className="pill complete">On</span> since {fmtDateTime(p.totpEnabledAt)}. You have {backupLeft} unused backup code{backupLeft === 1 ? "" : "s"}.</p>
            <DisableTwoStepForm />
          </>
        ) : (
          <>
            <p>Ask for a code from your phone as well as your password when you log in. The FTC Safeguards Rule expects this for systems that hold client tax information.</p>
            <form action={beginTwoStepAction}><button className="btn">Turn on two-step login</button></form>
          </>
        )}
      </div>
      <div className="card">
        <h2>Notifications and file retention</h2>
        <PreferencesForm notifyUploads={p.notifyUploads} retentionMonths={p.retentionMonths} />
      </div>
      <div className="card">
        <h2>Recent account activity</h2>
        {security.length === 0 ? (
          <p className="muted">Nothing yet.</p>
        ) : (
          <ul className="files">
            {security.map((e) => (
              <li key={e.id}>{fmtDateTime(e.createdAt)}: {ACTIVITY_TEXT[e.kind]}{e.detail ? ` (${e.detail})` : ""}</li>
            ))}
          </ul>
        )}
      </div>
      <div className="card">
        <h2>Delete account</h2>
        <p className="muted">Deletes your account, every client, and every uploaded file for good. Download anything you need first. {billingEnabled() && "Your subscription is cancelled."}</p>
        <DeleteAccountForm />
      </div>
    </div>
  );
}
