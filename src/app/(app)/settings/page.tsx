import { requirePreparer } from "@/lib/auth";
import { cardsEnabled, onPlan, planLeft, PLAN_LIMIT } from "@/lib/billing";
import { db } from "@/lib/db";
import { ACTIVITY_TEXT } from "@/lib/activity";
import { fmtDate, fmtDateTime } from "@/lib/format";
import { beginTwoStepAction, openBillingPortalAction, removeLogoAction, startPlanAction } from "@/app/actions/settings";
import { CompanyForm, DeleteAccountForm, DisableTwoStepForm, LogoForm, PasswordForm, ProfileForm } from "./SettingsForms";

export const dynamic = "force-dynamic";
export const metadata = { title: "Settings" };

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ billing?: string }> }) {
  const p = await requirePreparer();
  const sp = await searchParams;
  const left = await planLeft(p);
  const activity = await db.activityEvent.findMany({ where: { preparerId: p.id, clientId: null }, orderBy: { createdAt: "desc" }, take: 10 });
  const backupLeft = p.totpEnabledAt ? await db.backupCode.count({ where: { preparerId: p.id, usedAt: null } }) : 0;
  return (
    <div className="col">
      <h1>Settings</h1>
      <div className="card">
        <h2>Your company</h2>
        <p className="muted">This is printed at the top of every proposal.</p>
        <CompanyForm company={p.company ?? p.name} phone={p.phone ?? ""} city={p.city ?? ""} license={p.license ?? ""} />
        <h3 style={{ marginTop: 26 }}>Logo</h3>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {p.logoKey && <p><img src={`/api/logo?v=${p.logoKey.slice(0, 6)}`} alt="Your logo" style={{ maxHeight: 70, maxWidth: 220 }} /></p>}
        <div className="row">
          <LogoForm hasLogo={!!p.logoKey} />
          {p.logoKey && <form action={removeLogoAction}><button className="linkbtn">Remove</button></form>}
        </div>
      </div>
      <div className="card" id="billing">
        <h2>Paying</h2>
        {sp.billing === "success" && !onPlan(p) && <div className="notice">Thanks. Your plan shows here within a minute.</div>}
        {onPlan(p) ? (
          <p>You&apos;re on the ten-a-month plan. {left} of {PLAN_LIMIT} left{p.currentPeriodEnd && (p.cancelAtPeriodEnd ? `. It ends ${fmtDate(p.currentPeriodEnd)}` : `. It renews ${fmtDate(p.currentPeriodEnd)}`)}.</p>
        ) : (
          <p>You pay $50 for each proposal when it&apos;s ready. If you send a lot of bids, $200 a month covers up to ten.</p>
        )}
        <div className="row">
          {cardsEnabled() && !onPlan(p) && <form action={startPlanAction}><button className="btn">Get ten a month for $200</button></form>}
          {cardsEnabled() && p.stripeCustomerId && <form action={openBillingPortalAction}><button className="btn secondary">Receipts and card</button></form>}
        </div>
      </div>
      <div className="card"><h2>Login</h2><ProfileForm name={p.name} email={p.email} /></div>
      <div className="card"><h2>Password</h2><PasswordForm /></div>
      <div className="card" id="two-step">
        <h2>Two-step login</h2>
        {p.totpEnabledAt ? (
          <><p>On since {fmtDateTime(p.totpEnabledAt)}. You have {backupLeft} unused backup code{backupLeft === 1 ? "" : "s"}.</p><DisableTwoStepForm /></>
        ) : (
          <><p>Ask for a code from your phone as well as your password when you log in.</p><form action={beginTwoStepAction}><button className="btn secondary">Turn on two-step login</button></form></>
        )}
      </div>
      <div className="card">
        <h2>Recent account activity</h2>
        {activity.length === 0 ? <p className="muted">Nothing yet.</p> : (
          <ul className="files">{activity.map((e) => <li key={e.id}>{fmtDateTime(e.createdAt)}: {ACTIVITY_TEXT[e.kind]}{e.detail ? ` (${e.detail})` : ""}</li>)}</ul>
        )}
      </div>
      <div className="card">
        <h2>Delete account</h2>
        <p className="muted">This deletes your account, every job, photo and proposal for good. Links you texted to customers stop working. A monthly plan is cancelled.</p>
        <DeleteAccountForm />
      </div>
    </div>
  );
}
