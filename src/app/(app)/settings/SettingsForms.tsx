"use client";

import { useActionState, useState } from "react";
import { useRouter } from "next/navigation";
import { sendImage, shrink } from "@/app/components/shrink";
import { changePasswordAction, deleteAccountAction, disableTwoStepAction, enableTwoStepAction, updateCompanyAction, updateProfileAction, type SettingsState } from "@/app/actions/settings";

function Msg({ s }: { s: SettingsState }) {
  if (s?.error) return <div className="error" role="alert">{s.error}</div>;
  if (s?.notice) return <div className="notice" role="status">{s.notice}</div>;
  return null;
}

export function ProfileForm({ name, email }: { name: string; email: string }) {
  const [state, action, pending] = useActionState(updateProfileAction, undefined);
  const [newEmail, setNewEmail] = useState(email);
  return (
    <form action={action}>
      <Msg s={state} />
      <div className="field">
        <label htmlFor="name">Your name</label>
        <input id="name" name="name" type="text" defaultValue={name} required />
      </div>
      <div className="field">
        <label htmlFor="email">Email</label>
        <input id="email" name="email" type="email" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} required />
      </div>
      {newEmail.trim().toLowerCase() !== email && (
        <div className="field">
          <label htmlFor="pw-email">Current password</label>
          <input id="pw-email" name="password" type="password" autoComplete="current-password" required />
        </div>
      )}
      <button className="btn small" disabled={pending}>Save login details</button>
    </form>
  );
}

export function CompanyForm({ company, phone, city, license }: { company: string; phone: string; city: string; license: string }) {
  const [state, action, pending] = useActionState(updateCompanyAction, undefined);
  return (
    <form action={action}>
      <Msg s={state} />
      <div className="field"><label htmlFor="company">Company name</label><input id="company" name="company" type="text" defaultValue={company} required /></div>
      <div className="grid2">
        <div className="field"><label htmlFor="phone">Phone</label><input id="phone" name="phone" type="tel" defaultValue={phone} autoComplete="tel" /></div>
        <div className="field"><label htmlFor="city">City</label><input id="city" name="city" type="text" defaultValue={city} placeholder="Los Angeles, CA" /></div>
      </div>
      <div className="field">
        <label htmlFor="license">CSLB license number</label>
        <input id="license" name="license" type="text" inputMode="numeric" defaultValue={license} />
        <div className="hint">We need this before we can send a proposal for $1,000 or more.</div>
      </div>
      <button className="btn" disabled={pending}>Save company details</button>
    </form>
  );
}

export function LogoForm({ hasLogo }: { hasLogo: boolean }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function pick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setBusy(true);
    setError(await shrink(file, 700, "image/png").then((b) => sendImage("/api/logo", b)).catch(() => "That file isn't a picture we can read. Use a JPEG or PNG."));
    setBusy(false);
    router.refresh();
  }
  return (
    <>
      {error && <div className="error" role="alert">{error}</div>}
      <label className="btn secondary filebtn">{busy ? "Uploading…" : hasLogo ? "Change logo" : "Add your logo"}<input type="file" accept="image/jpeg,image/png" onChange={pick} disabled={busy} /></label>
    </>
  );
}

export function PasswordForm() {
  const [state, action, pending] = useActionState(changePasswordAction, undefined);
  return (
    <form action={action}>
      <Msg s={state} />
      <div className="grid2">
        <div className="field"><label htmlFor="cur">Current password</label><input id="cur" name="currentPassword" type="password" autoComplete="current-password" required /></div>
        <div className="field"><label htmlFor="new">New password</label><input id="new" name="newPassword" type="password" autoComplete="new-password" required /><div className="hint">At least 10 characters.</div></div>
      </div>
      <button className="btn small" disabled={pending}>Change password</button>
    </form>
  );
}

export function DeleteAccountForm() {
  const [state, action, pending] = useActionState(deleteAccountAction, undefined);
  return (
    <details>
      <summary>Delete my account</summary>
      <form action={action} style={{ marginTop: 12 }}>
        <Msg s={state} />
        <div className="grid2">
          <div className="field"><label htmlFor="confirm">Type your email to confirm</label><input id="confirm" name="confirm" type="text" autoComplete="off" required /></div>
          <div className="field"><label htmlFor="pw-del">Password</label><input id="pw-del" name="password" type="password" autoComplete="current-password" required /></div>
        </div>
        <button className="btn danger" disabled={pending}>Delete account and all files</button>
      </form>
    </details>
  );
}

export function EnableTwoStepForm() {
  const [state, action, pending] = useActionState(enableTwoStepAction, undefined);
  if (state?.codes) {
    return (
      <div>
        <div className="notice">Two-step login is on.</div>
        <p><b>Save these backup codes now.</b> Each one works once if you lose your phone. They won&apos;t be shown again.</p>
        <pre data-testid="backup-codes" style={{ background: "var(--bg)", padding: 12, borderRadius: 8, columns: 2, fontSize: "1rem" }}>{state.codes.join("\n")}</pre>
        <a className="btn" href="/settings">Done</a>
      </div>
    );
  }
  return (
    <form action={action} className="row">
      {state?.error && <div className="error" role="alert" style={{ width: "100%" }}>{state.error}</div>}
      <input name="code" type="text" inputMode="numeric" autoComplete="one-time-code" placeholder="123456" maxLength={7} required style={{ maxWidth: 140, fontSize: "1.2rem", letterSpacing: ".15em" }} />
      <button className="btn" disabled={pending}>Turn on</button>
    </form>
  );
}

export function DisableTwoStepForm() {
  const [state, action, pending] = useActionState(disableTwoStepAction, undefined);
  return (
    <details>
      <summary>Turn off two-step login</summary>
      <form action={action} style={{ marginTop: 10 }}>
        <Msg s={state} />
        <div className="grid2">
          <div className="field"><label htmlFor="pw-2s">Password</label><input id="pw-2s" name="password" type="password" required /></div>
          <div className="field"><label htmlFor="code-2s">Code from your app</label><input id="code-2s" name="code" type="text" autoComplete="one-time-code" required /></div>
        </div>
        <button className="btn danger small" disabled={pending}>Turn off</button>
      </form>
    </details>
  );
}
