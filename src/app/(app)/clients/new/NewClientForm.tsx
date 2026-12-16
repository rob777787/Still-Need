"use client";

import { useActionState } from "react";
import { createClientAction } from "@/app/actions/clients";
import type { ChecklistEntry } from "@/lib/checklist";

export function KindTag({ kind }: { kind: "FILE" | "TEXT" }) {
  return <span className={`kindtag ${kind === "TEXT" ? "text" : "file"}`}>{kind === "TEXT" ? "typed" : "files"}</span>;
}

export function ChecklistPicker({ items, checked }: { items: ChecklistEntry[]; checked: string[] }) {
  return (
    <>
      <div className="grid2" style={{ gap: 4 }}>
        {items.map((i) => (
          <label key={i.label} className="pick">
            <input type="checkbox" name="items" value={i.label} defaultChecked={checked.includes(i.label)} /> <span>{i.label}</span> <KindTag kind={i.kind} />
          </label>
        ))}
      </div>
      <div className="grid2" style={{ marginTop: 14, alignItems: "start" }}>
        <div className="field">
          <label htmlFor="extra">Anything else <small>(one per line)</small></label>
          <textarea id="extra" name="extra" rows={3} placeholder="e.g. Domain login details (send separately)" />
        </div>
        <div className="field">
          <label htmlFor="extraKind">They send those by</label>
          <select id="extraKind" name="extraKind" defaultValue="FILE">
            <option value="FILE">Uploading files</option>
            <option value="TEXT">Typing an answer (or a file)</option>
          </select>
        </div>
      </div>
    </>
  );
}

export function NewClientForm({ checklist, starter }: { checklist: ChecklistEntry[]; starter: string[] }) {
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
        <div className="grid2">
          <div className="field"><label htmlFor="project">Project <small>(optional)</small></label><input id="project" name="project" type="text" maxLength={120} placeholder="e.g. Rosa's Bakery website" /></div>
          <div className="field"><label htmlFor="dueDate">Content needed by <small>(optional)</small></label><input id="dueDate" name="dueDate" type="date" /></div>
        </div>
      </div>
      <div className="card">
        <h2>What this client still owes you</h2>
        <p className="muted">Tick what you need. &ldquo;Files&rdquo; rows take uploads like logos and photos. &ldquo;Typed&rdquo; rows give the client a box to write in, and they can attach a file too. You can change the list later.</p>
        <ChecklistPicker items={checklist} checked={starter} />
      </div>
      <div style={{ marginTop: 16 }}><button className="btn" disabled={pending}>{pending ? "Saving…" : "Add client"}</button></div>
    </form>
  );
}
