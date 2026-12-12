"use client";

import { useActionState, useState } from "react";
import { rolloverAction, sendAllLinksAction } from "@/app/actions/bulk";

export function SendAllLinks({ taxYear, count, names }: { taxYear: number; count: number; names: string[] }) {
  const [state, action, pending] = useActionState(sendAllLinksAction, undefined);
  const [asking, setAsking] = useState(false);
  if (state?.notice || state?.error) {
    return (
      <div className={state.error ? "error" : "notice"} role="status" data-testid="send-all-result">
        {state.error ?? state.notice}
        {state.failed && state.failed.length > 0 && (
          <ul style={{ margin: "6px 0 0", paddingLeft: 18 }}>{state.failed.slice(0, 20).map((f) => <li key={f}>{f}</li>)}</ul>
        )}
      </div>
    );
  }
  if (count === 0) return null;
  return (
    <div className="bulkbar">
      <div>
        <b>{count} {count === 1 ? "client hasn't" : "clients haven't"} been sent a link yet.</b>{" "}
        <span className="muted">{names.slice(0, 3).join(", ")}{count > 3 ? ` and ${count - 3} more` : ""}.</span>
      </div>
      {!asking ? (
        <button type="button" className="btn" onClick={() => setAsking(true)}>Email {count === 1 ? "their link" : `all ${count} their links`}</button>
      ) : (
        <form action={action} className="row">
          <input type="hidden" name="taxYear" value={taxYear} />
          <span>Send {count} {count === 1 ? "email" : "emails"} now?</span>
          <button className="btn" disabled={pending}>{pending ? "Sending…" : "Yes, send them"}</button>
          <button type="button" className="btn ghost" onClick={() => setAsking(false)} disabled={pending}>Cancel</button>
        </form>
      )}
    </div>
  );
}

export function Rollover({ from, to, count }: { from: number; to: number; count: number }) {
  const [state, action, pending] = useActionState(rolloverAction, undefined);
  if (state?.notice || state?.error) {
    return (
      <div className={state.error ? "error" : "notice"} role="status">
        {state.error ?? state.notice}{" "}
        {state.notice && <a href={`/dashboard?year=${to}`}><b>See {to}</b></a>}
      </div>
    );
  }
  return (
    <form action={action} className="bulkbar">
      <input type="hidden" name="from" value={from} />
      <div>
        <b>Starting {to}?</b> <span className="muted">Copy these {count} clients into {to} with the same document lists. Nothing is sent until you say so.</span>
      </div>
      <button className="btn" disabled={pending}>{pending ? "Copying…" : `Copy to ${to}`}</button>
    </form>
  );
}
