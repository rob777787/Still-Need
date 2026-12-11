"use client";

import { useActionState, useState } from "react";
import { changePasswordAction, deleteAccountAction, updateProfileAction, type SettingsState } from "@/app/actions/settings";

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
