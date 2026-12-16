"use client";

import { useActionState, useState } from "react";
import { sendAllLinksAction } from "@/app/actions/bulk";

export function SendAllLinks({ count, names }: { count: number; names: string[] }) {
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
          <span>Send {count} {count === 1 ? "email" : "emails"} now?</span>
          <button className="btn" disabled={pending}>{pending ? "Sending…" : "Yes, send them"}</button>
          <button type="button" className="btn ghost" onClick={() => setAsking(false)} disabled={pending}>Cancel</button>
        </form>
      )}
    </div>
  );
}
