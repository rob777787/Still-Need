"use client";

import { useActionState } from "react";
import { createClientAction } from "@/app/actions/clients";

export function NewClientForm({ checklist, taxYear }: { checklist: string[]; taxYear: number }) {
  const [state, action, pending] = useActionState(createClientAction, undefined);
  return (
    <form action={action}>
      {state?.error && <div className="error" role="alert">{state.error}</div>}
      <div className="card">
        <div className="grid2">
          <div className="field"><label htmlFor="firstName">First name</label><input id="firstName" name="firstName" type="text" required /></div>
          <div className="field"><label htmlFor="lastName">Last name</label><input id="lastName" name="lastName" type="text" required /></div>
          <div className="field"><label htmlFor="email">Email <small>(optional)</small></label><input id="email" name="email" type="email" /></div>
          <div className="field"><label htmlFor="mobile">Mobile <small>(optional)</small></label><input id="mobile" name="mobile" type="tel" /></div>
        </div>
        <div className="hint" style={{ marginTop: -6, marginBottom: 12 }}>Add at least one of email or mobile. Reminders go by email.</div>
        <div className="field" style={{ maxWidth: 160 }}>
          <label htmlFor="taxYear">Tax year</label>
          <input id="taxYear" name="taxYear" type="number" defaultValue={taxYear} min={2000} max={2100} required />
        </div>
      </div>
      <div className="card">
        <h2>Documents this client still owes</h2>
        <p className="muted">Uncheck anything that doesn&apos;t apply. Each row takes as many files as the client has (three W-2s go on one W-2 row). You can change this list later.</p>
        <div className="grid2" style={{ gap: 4 }}>
          {checklist.map((label) => (
            <label key={label} style={{ fontWeight: 400, display: "flex", gap: 8, alignItems: "center" }}>
              <input type="checkbox" name="items" value={label} defaultChecked /> {label}
            </label>
          ))}
        </div>
        <div className="field" style={{ marginTop: 14 }}>
          <label htmlFor="extra">Other documents <small>(one per line)</small></label>
          <textarea id="extra" name="extra" rows={3} style={{ width: "100%", font: "inherit", padding: 8, borderRadius: 8, border: "1px solid #cfcac0" }} placeholder="e.g. Brokerage year-end summary" />
        </div>
      </div>
      <div style={{ marginTop: 16 }}><button className="btn" disabled={pending}>{pending ? "Saving…" : "Add client"}</button></div>
    </form>
  );
}
