"use client";

import { useRef, useState } from "react";

export type CItem = { id: string; label: string; inPerson: boolean; dontHave: boolean; files: { id: string; name: string }[] };

type UploadState = { phase: "idle" } | { phase: "uploading"; pct: number } | { phase: "done"; name: string } | { phase: "error"; message: string };

const MAX = 15 * 1024 * 1024;
const ACCEPT = "image/jpeg,image/png,image/heic,image/heif,application/pdf,.heic,.heif,.jpg,.jpeg,.png,.pdf";

function upload(token: string, itemId: string, file: File, onPct: (n: number) => void): Promise<{ ok: true; files: CItem["files"] } | { ok: false; message: string }> {
  return new Promise((resolve) => {
    const xhr = new XMLHttpRequest();
    const fd = new FormData();
    fd.append("itemId", itemId);
    fd.append("file", file);
    xhr.open("POST", `/api/c/${encodeURIComponent(token)}/upload`);
    xhr.upload.onprogress = (e) => e.lengthComputable && onPct(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => {
      let body: { ok?: boolean; files?: CItem["files"]; error?: string } = {};
      try {
        body = JSON.parse(xhr.responseText);
      } catch {}
      if (xhr.status === 200 && body.ok && body.files) resolve({ ok: true, files: body.files });
      else resolve({ ok: false, message: body.error ?? "Upload failed. Please try again." });
    };
    xhr.onerror = () => resolve({ ok: false, message: "Upload failed. Check your connection and try again." });
    xhr.ontimeout = xhr.onerror;
    xhr.timeout = 5 * 60_000;
    xhr.send(fd);
  });
}

function Item({ token, item, onChange }: { token: string; item: CItem; onChange: (i: CItem) => void }) {
  const [st, setSt] = useState<UploadState>({ phase: "idle" });
  const cam = useRef<HTMLInputElement>(null);
  const pick = useRef<HTMLInputElement>(null);
  const received = item.files.length > 0 || item.inPerson;
  const busy = st.phase === "uploading";

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > MAX) return setSt({ phase: "error", message: "That file is too big. The limit is 15 MB." });
    setSt({ phase: "uploading", pct: 0 });
    const r = await upload(token, item.id, file, (pct) => setSt({ phase: "uploading", pct }));
    if (r.ok) {
      // Only now, after the server confirmed the file is stored, does the item show as received.
      onChange({ ...item, files: r.files, dontHave: false });
      setSt({ phase: "done", name: r.files.at(-1)?.name ?? file.name });
    } else {
      setSt({ phase: "error", message: r.message });
    }
  }

  async function dontHave(undo: boolean) {
    const res = await fetch(`/api/c/${encodeURIComponent(token)}/dont-have`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ itemId: item.id, undo }),
    }).catch(() => null);
    if (res?.ok) onChange({ ...item, dontHave: !undo });
    else setSt({ phase: "error", message: "That didn't go through. Please try again." });
  }

  return (
    <section className={`citem${received ? " done" : ""}`} data-testid="citem" data-label={item.label} data-received={received ? "1" : "0"}>
      <h2>
        {received ? <span className="check" aria-hidden>✓</span> : <span className="dot" aria-hidden />}
        <span>{item.label}</span>
      </h2>
      {item.inPerson && <ul className="cfiles"><li>Handed in person</li></ul>}
      {item.files.length > 0 && (
        <ul className="cfiles">{item.files.map((f) => <li key={f.id}>{f.name}</li>)}</ul>
      )}
      {!received && item.dontHave && st.phase !== "uploading" && (
        <div className="cmsg info">You said you don&apos;t have this. We let them know. <button className="linkbtn" onClick={() => dontHave(true)}>Undo</button></div>
      )}

      {busy && (
        <div aria-live="polite">
          <div className="progress"><div style={{ width: `${st.pct}%` }} /></div>
          <div className="muted" style={{ fontSize: "1rem", marginTop: 6 }}>Uploading… {st.pct}%{st.pct === 100 ? " (saving)" : ""}</div>
        </div>
      )}
      {st.phase === "error" && <div className="cmsg err" role="alert">{st.message}{!received && " This one is still missing."}</div>}
      {st.phase === "done" && <div className="cmsg info" role="status">Got it. {st.name} is saved.</div>}

      {!item.inPerson && (
        <>
          <input ref={cam} type="file" accept="image/*" capture="environment" hidden onChange={onFile} />
          <input ref={pick} type="file" accept={ACCEPT} hidden onChange={onFile} data-testid="file-input" />
          <div className="cactions">
            <button type="button" className="cbtn" disabled={busy} aria-disabled={busy} onClick={() => cam.current?.click()}>
              {received ? "Add a photo" : "Take photo"}
            </button>
            <button type="button" className="cbtn alt" disabled={busy} aria-disabled={busy} onClick={() => pick.current?.click()}>
              {received ? "Add a file" : "Upload file"}
            </button>
          </div>
          {!received && !item.dontHave && !busy && (
            <button type="button" className="nothave" onClick={() => dontHave(false)}>I don&apos;t have this</button>
          )}
        </>
      )}
    </section>
  );
}

export function ClientChecklist({ token, initial, preparerName }: { token: string; initial: CItem[]; preparerName: string }) {
  const [items, setItems] = useState(initial);
  const missing = items.filter((i) => i.files.length === 0 && !i.inPerson);
  const update = (next: CItem) => setItems((all) => all.map((i) => (i.id === next.id ? next : i)));

  if (items.length > 0 && missing.length === 0) {
    return (
      <>
        <div className="alldone" role="status" data-testid="all-done">
          <div className="big">✓</div>
          <h2 style={{ fontSize: "1.5rem", marginTop: 8 }}>You&apos;re done</h2>
          <p style={{ margin: 0 }}>{preparerName} has everything on the list. You can close this page. No more reminders.</p>
        </div>
        {items.map((i) => <Item key={i.id} token={token} item={i} onChange={update} />)}
      </>
    );
  }
  return (
    <>
      <p style={{ fontWeight: 700 }} data-testid="remaining">
        {missing.length} of {items.length} still needed
      </p>
      {items.map((i) => <Item key={i.id} token={token} item={i} onChange={update} />)}
    </>
  );
}
