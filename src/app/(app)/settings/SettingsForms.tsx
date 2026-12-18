"use client";

import { useActionState, useState } from "react";
import { changePasswordAction, deleteAccountAction, disableTwoStepAction, enableTwoStepAction, preferencesAction, updateProfileAction, type SettingsState } from "@/app/actions/settings";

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
        <label htmlFor="name">Name or practice name</label>
        <input id="name" name="name" type="text" defaultValue={name} required />
        <div className="hint">Clients see this on their upload page and in emails.</div>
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
      <button className="btn small" disabled={pending}>Save profile</button>
    </form>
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
        <pre data-testid="backup-codes" style={{ background: "var(--soft)", padding: 12, borderRadius: 8, columns: 2, fontSize: "1rem" }}>{state.codes.join("\n")}</pre>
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

export function PreferencesForm({ notifyUploads, retentionMonths }: { notifyUploads: boolean; retentionMonths: number | null }) {
  const [state, action, pending] = useActionState(preferencesAction, undefined);
  return (
    <form action={action}>
      <Msg s={state} />
      <label style={{ fontWeight: 400, display: "flex", gap: 8, alignItems: "center" }}>
        <input type="checkbox" name="notifyUploads" defaultChecked={notifyUploads} /> Email me when a client uploads (at most once every 30 minutes per client) and when a list is complete
      </label>
      <div className="field" style={{ marginTop: 14 }}>
        <label htmlFor="retention">Delete uploaded files automatically</label>
        <select id="retention" name="retention" defaultValue={retentionMonths ? String(retentionMonths) : ""} style={{ maxWidth: 360 }}>
          <option value="">Never (keep until I delete them)</option>
          <option value="6">6 months after I archive the client</option>
          <option value="12">12 months after I archive the client</option>
          <option value="24">24 months after I archive the client</option>
          <option value="36">36 months after I archive the client</option>
          <option value="60">60 months after I archive the client</option>
        </select>
        <div className="hint">Keeping fewer old documents means less to lose. Download what you need before archiving. The client record and activity history stay.</div>
      </div>
      <button className="btn small" disabled={pending}>Save</button>
    </form>
  );
}
