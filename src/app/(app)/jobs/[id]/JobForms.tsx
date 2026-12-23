"use client";

import { useActionState, useState } from "react";
import { askChangeAction } from "@/app/actions/jobs";

export function ChangeForm({ jobId }: { jobId: string }) {
  const [state, action, pending] = useActionState(askChangeAction.bind(null, jobId), undefined);
  if (state?.notice) return <div className="notice" role="status">{state.notice}</div>;
  return (
    <form action={action}>
      {state?.error && <div className="error" role="alert">{state.error}</div>}
      <div className="field"><label htmlFor="note">What should be different?</label><textarea id="note" name="note" rows={3} required maxLength={2000} /></div>
      <button className="btn secondary" disabled={pending}>Ask for this change</button>
    </form>
  );
}

export function ShareBox({ url, pdf, customer }: { url: string; pdf: string; customer: string }) {
  const [said, setSaid] = useState<string | null>(null);
  const text = `Hi ${customer.split(" ")[0]}, here's the proposal for your job: ${url}`;
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setSaid("Copied. Paste it into a text.");
    } catch {
      setSaid("Press and hold the message to copy it.");
    }
  }
  return (
    <div className="card" data-testid="share">
      <h2>Send it to {customer}</h2>
      <p className="notes" data-testid="sharetext" style={{ background: "var(--bg)", padding: "12px 14px", borderRadius: 4, marginBottom: 14 }}>{text}</p>
      <div className="row">
        <button className="btn" onClick={copy}>Copy the text</button>
        <a className="btn secondary" href={pdf}>Download PDF</a>
        <span role="status">{said}</span>
      </div>
    </div>
  );
}
