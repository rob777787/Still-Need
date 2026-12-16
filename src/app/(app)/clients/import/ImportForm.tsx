"use client";

import Link from "next/link";
import { useActionState } from "react";
import { importClientsAction } from "@/app/actions/bulk";
import { ChecklistPicker } from "../new/NewClientForm";
import type { ChecklistEntry } from "@/lib/checklist";

const TEMPLATE = "First name,Last name,Email,Mobile,Project\nRosa,Martinez,rosa@example.com,(555) 010-2244,Rosa's Bakery website\nJames,Carter,,(555) 010-7781,Carter Plumbing site\n";

export function ImportForm({ checklist, starter }: { checklist: ChecklistEntry[]; starter: string[] }) {
  const [state, action, pending] = useActionState(importClientsAction, undefined);

  if (state?.added !== undefined) {
    return (
      <div className="card" data-testid="import-result">
        <h2>{state.added === 0 ? "No new clients added" : `Added ${state.added} ${state.added === 1 ? "client" : "clients"}`}</h2>
        {state.duplicates ? <p className="muted">{state.duplicates} {state.duplicates === 1 ? "was" : "were"} already on your list, so we skipped {state.duplicates === 1 ? "it" : "them"}.</p> : null}
        {state.skipped && state.skipped.length > 0 && (
          <>
            <p><b>{state.skipped.length} {state.skipped.length === 1 ? "row needs" : "rows need"} fixing.</b> Fix {state.skipped.length === 1 ? "it" : "them"} in your spreadsheet and import again. Clients already added won&apos;t be doubled.</p>
            <div className="tablecard" style={{ marginBottom: 14 }}>
              <table>
                <thead><tr><th>Row</th><th>What&apos;s wrong</th><th className="hide-sm">Row contents</th></tr></thead>
                <tbody>
                  {state.skipped.slice(0, 100).map((s) => (
                    <tr key={s.line}><td>{s.line}</td><td>{s.reason}</td><td className="hide-sm"><small>{s.text}</small></td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
        <div className="row">
          <Link className="btn" href="/dashboard">Go to your clients</Link>
          <Link className="btn secondary" href="/clients/import">Import another file</Link>
        </div>
      </div>
    );
  }

  return (
    <form action={action}>
      {state?.error && <div className="error" role="alert">{state.error}</div>}
      <div className="card">
        <h2>1. Your client list</h2>
        <p className="muted">
          The first row must name the columns: <b>First name</b>, <b>Last name</b> (or one <b>Name</b> column), <b>Email</b> and <b>Mobile</b>.
          A <b>Project</b> (or <b>Business</b>) column is optional. Each client needs an email or a mobile number.{" "}
          <a href={`data:text/csv;charset=utf-8,${encodeURIComponent(TEMPLATE)}`} download="still-need-clients.csv">Download a sample file</a>
        </p>
        <div className="field">
          <label htmlFor="file">CSV file</label>
          <input id="file" name="file" type="file" accept=".csv,.txt,text/csv,text/plain" />
        </div>
        <details>
          <summary>Or paste rows from a spreadsheet instead</summary>
          <textarea name="pasted" rows={6} style={{ marginTop: 8, fontFamily: "ui-monospace, monospace", fontSize: ".85rem" }} placeholder={TEMPLATE} />
        </details>
      </div>

      <div className="card">
        <h2>2. What they all still owe you</h2>
        <p className="muted">Everyone starts with this list. Untick what most clients won&apos;t need. You can change any client&apos;s list later.</p>
        <ChecklistPicker items={checklist} checked={starter} />
      </div>

      <div style={{ marginTop: 16 }} className="row">
        <button className="btn" disabled={pending}>{pending ? "Importing…" : "Import clients"}</button>
        <small>Nothing is sent to clients yet. You choose when to send links.</small>
      </div>
    </form>
  );
}
