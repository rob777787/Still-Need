"use client";

import { useActionState, useState } from "react";
import { deleteFileAction, emailLinkAction, markLinkSentAction, sendReminderNowAction, updateClientAction } from "@/app/actions/clients";

async function copy(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Fallback for browsers without the async clipboard API.
    const ta = document.createElement("textarea");
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    return ok;
  }
}

export function LinkButtons({ clientId, url, sms, hasEmail, mobile }: { clientId: string; url: string; sms: string; hasEmail: boolean; mobile: string | null }) {
  const [msg, setMsg] = useState<string | null>(null);
  const [emailState, emailAction, emailing] = useActionState(emailLinkAction, undefined);
  const doCopy = async (text: string, what: string) => {
    const ok = await copy(text);
    setMsg(ok ? `${what} copied.` : "Couldn't copy. Select the link and copy it by hand.");
    if (ok) await markLinkSentAction(clientId);
  };
  return (
    <div style={{ marginTop: 10 }}>
      <div className="row">
        <button type="button" className="btn secondary" onClick={() => doCopy(url, "Link")}>Copy link</button>
        {hasEmail && (
          <form action={emailAction}>
            <input type="hidden" name="clientId" value={clientId} />
            <button className="btn" disabled={emailing}>{emailing ? "Sending…" : "Email link"}</button>
          </form>
        )}
        <button type="button" className="btn secondary" onClick={() => doCopy(sms, "Text")}>Copy text</button>
        {mobile && <small>Paste it into a text to {mobile}.</small>}
      </div>
      {msg && <div className="notice" style={{ marginTop: 10 }} role="status">{msg}</div>}
      {emailState?.notice && <div className="notice" style={{ marginTop: 10 }} role="status">{emailState.notice}</div>}
      {emailState?.error && <div className="error" style={{ marginTop: 10 }} role="alert">{emailState.error}</div>}
    </div>
  );
}

export function ReminderNow({ clientId }: { clientId: string }) {
  const [state, action, pending] = useActionState(sendReminderNowAction, undefined);
  return (
    <form action={action} style={{ marginTop: 10 }}>
      <input type="hidden" name="clientId" value={clientId} />
      <button className="btn small" disabled={pending}>{pending ? "Sending…" : "Send a reminder now"}</button>
      {state?.notice && <span className="muted" style={{ marginLeft: 10 }} role="status">{state.notice}</span>}
      {state?.error && <span style={{ marginLeft: 10, color: "var(--bad)" }} role="alert">{state.error}</span>}
    </form>
  );
}

type C = { id: string; firstName: string; lastName: string; email: string; mobile: string; project: string; dueDate: string };

export function EditClient({ client }: { client: C }) {
  const [state, action, pending] = useActionState(updateClientAction, undefined);
  return (
    <form action={action} style={{ marginTop: 12 }}>
      {state?.error && <div className="error" role="alert">{state.error}</div>}
      {state?.notice && <div className="notice" role="status">{state.notice}</div>}
      <input type="hidden" name="clientId" value={client.id} />
      <div className="grid2">
        <div className="field"><label>First name</label><input name="firstName" type="text" defaultValue={client.firstName} required /></div>
        <div className="field"><label>Last name</label><input name="lastName" type="text" defaultValue={client.lastName} required /></div>
        <div className="field"><label>Email</label><input name="email" type="email" defaultValue={client.email} /></div>
        <div className="field"><label>Mobile</label><input name="mobile" type="tel" defaultValue={client.mobile} /></div>
        <div className="field"><label>Project</label><input name="project" type="text" maxLength={120} defaultValue={client.project} /></div>
        <div className="field"><label>Content needed by</label><input name="dueDate" type="date" defaultValue={client.dueDate} /></div>
      </div>
      <button className="btn small" disabled={pending}>Save</button>
    </form>
  );
}

export function ConfirmDelete({ fileId, name }: { fileId: string; name: string }) {
  const [asking, setAsking] = useState(false);
  if (!asking) return <button type="button" className="linkbtn" style={{ fontSize: ".82rem", color: "var(--muted)" }} onClick={() => setAsking(true)}>Delete</button>;
  return (
    <form action={deleteFileAction} className="inline-form">
      <input type="hidden" name="fileId" value={fileId} />
      <small>Delete {name} for good? </small>
      <button className="btn danger small">Delete</button>{" "}
      <button type="button" className="btn ghost small" onClick={() => setAsking(false)}>Keep</button>
    </form>
  );
}

export function CopyAnswer({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className="btn ghost small"
      onClick={async () => {
        setDone(await copy(text));
        setTimeout(() => setDone(false), 2000);
      }}
    >
      {done ? "Copied" : "Copy"}
    </button>
  );
}
