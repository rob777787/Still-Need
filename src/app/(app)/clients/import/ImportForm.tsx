"use client";

import Link from "next/link";
import { useActionState } from "react";
import { importClientsAction } from "@/app/actions/bulk";

const STARTER = ["W-2", "1099-INT", "1098 mortgage interest", "1095 health coverage", "Photo ID"];
const TEMPLATE = "First name,Last name,Email,Mobile\nMaria,Lopez,maria@example.com,(555) 010-2244\nJames,Carter,,(555) 010-7781\n";

export function ImportForm({ checklist, taxYear }: { checklist: string[]; taxYear: number }) {
  const [state, action, pending] = useActionState(importClientsAction, undefined);

  if (state?.added !== undefined) {
    return (
      <div className="card" data-testid="import-result">
        <h2>{state.added === 0 ? "No new clients added" : `Added ${state.added} ${state.added === 1 ? "client" : "clients"} to ${state.year}`}</h2>
        {state.duplicates ? <p className="muted">{state.duplicates} {state.duplicates === 1 ? "was" : "were"} already on your {state.year} list, so we skipped {state.duplicates === 1 ? "it" : "them"}.</p> : null}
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
          <Link className="btn" href={`/dashboard?year=${state.year}`}>Go to your clients</Link>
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
          Each client needs an email or a mobile number.{" "}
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
        <div className="grid2" style={{ gap: 4 }}>
          {checklist.map((label) => (
            <label key={label} style={{ fontWeight: 400, display: "flex", gap: 8, alignItems: "center" }}>
              <input type="checkbox" name="items" value={label} defaultChecked={STARTER.includes(label)} /> {label}
            </label>
          ))}
        </div>
        <div className="field" style={{ marginTop: 14 }}>
          <label htmlFor="extra">Other documents <small>(one per line)</small></label>
          <textarea id="extra" name="extra" rows={2} placeholder="e.g. Brokerage year-end summary" />
        </div>
        <div className="field" style={{ maxWidth: 160, marginBottom: 0 }}>
          <label htmlFor="taxYear">Tax year</label>
          <input id="taxYear" name="taxYear" type="number" defaultValue={taxYear} min={2000} max={2100} required />
        </div>
      </div>

      <div style={{ marginTop: 16 }} className="row">
        <button className="btn" disabled={pending}>{pending ? "Importing…" : "Import clients"}</button>
        <small>Nothing is sent to clients yet. You choose when to send links.</small>
      </div>
    </form>
  );
}
