"use client";

import { useRef, useState } from "react";
import { Stamp } from "@/app/components/Logo";

export type CItem = { id: string; label: string; kind: "FILE" | "TEXT"; hint: string | null; answer: string | null; inPerson: boolean; dontHave: boolean; files: { id: string; name: string }[]; receivedAt: string | null; fresh?: boolean };

const stampDay = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }).toUpperCase() : undefined);

const CameraIcon = () => (
  <svg width="22" height="20" viewBox="0 0 22 20" aria-hidden><path d="M2 6.5A2 2 0 0 1 4 4.5h3l1.6-2.5h4.8L15 4.5h3a2 2 0 0 1 2 2V16a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" /><circle cx="11" cy="11" r="3.6" fill="none" stroke="currentColor" strokeWidth="1.8" /></svg>
);
const FileIcon = () => (
  <svg width="18" height="20" viewBox="0 0 18 20" aria-hidden><path d="M3 1.5h8l4.5 4.5v12a.5.5 0 0 1-.5.5H3a.5.5 0 0 1-.5-.5V2a.5.5 0 0 1 .5-.5z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" /><path d="M11 1.5V6h4.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" /></svg>
);

type UploadState = { phase: "idle" } | { phase: "uploading"; pct: number } | { phase: "done"; name: string } | { phase: "error"; message: string };

const MAX_MB = 25; // matches MAX_UPLOAD_MB on the server
const MAX = MAX_MB * 1024 * 1024;
const ACCEPT = "image/*,application/pdf,.heic,.heif,.jpg,.jpeg,.png,.gif,.webp,.svg,.pdf,.ai,.eps,.psd,.zip,.docx,.xlsx,.pptx";
const MAX_CHARS = 20_000; // matches MAX_ANSWER_CHARS on the server

export const isReceived = (i: CItem) => i.files.length > 0 || !!i.answer || i.inPerson;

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
  const received = isReceived(item);
  const busy = st.phase === "uploading";
  const isText = item.kind === "TEXT";
  const [draft, setDraft] = useState(item.answer ?? "");
  const [saving, setSaving] = useState(false);
  const [showUpload, setShowUpload] = useState(!isText || item.files.length > 0);
  const dirty = draft.trim() !== (item.answer ?? "");

  async function saveAnswer() {
    if (draft.length > MAX_CHARS) return setSt({ phase: "error", message: `That's too long. Keep it under ${MAX_CHARS.toLocaleString("en-US")} characters, or upload it as a file.` });
    setSaving(true);
    const res = await fetch(`/api/c/${encodeURIComponent(token)}/answer`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ itemId: item.id, text: draft }),
    }).catch(() => null);
    const body = res ? await res.json().catch(() => ({})) : {};
    setSaving(false);
    if (res?.ok && body.ok) {
      const answer: string | null = body.answer ?? null;
      setDraft(answer ?? "");
      onChange({ ...item, answer, dontHave: answer ? false : item.dontHave, receivedAt: answer ? new Date().toISOString() : item.receivedAt, fresh: !!answer && !item.answer });
      setSt(answer ? { phase: "done", name: "" } : { phase: "idle" });
    } else {
      setSt({ phase: "error", message: body.error ?? "That didn't save. Check your connection and try again." });
    }
  }

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > MAX) return setSt({ phase: "error", message: `That file is too big. The limit is ${MAX_MB} MB.` });
    setSt({ phase: "uploading", pct: 0 });
    const r = await upload(token, item.id, file, (pct) => setSt({ phase: "uploading", pct }));
    if (r.ok) {
      // Only now, after the server confirmed the file is stored, does the item show as received.
      onChange({ ...item, files: r.files, dontHave: false, receivedAt: new Date().toISOString(), fresh: true });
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
      <div className="citem-head">
        <h2>{item.label}</h2>
        {item.inPerson ? <Stamp label="Handed in" /> : received ? <StampFresh fresh={!!item.fresh} date={stampDay(item.receivedAt)} /> : null}
      </div>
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
      {st.phase === "done" && (
        <div className="cmsg info" role="status">{st.name ? <>Got it. {st.name} is saved and sent.</> : <>Saved and sent. You can change it any time.</>}</div>
      )}

      {!item.inPerson && isText && (
        <div className="canswer">
          <label className="sr-only" htmlFor={`a-${item.id}`}>{item.label}</label>
          <textarea
            id={`a-${item.id}`}
            data-testid="answer"
            rows={5}
            maxLength={MAX_CHARS}
            value={draft}
            placeholder={item.hint ?? "Type your answer here."}
            onChange={(e) => { setDraft(e.target.value); if (st.phase === "done") setSt({ phase: "idle" }); }}
          />
          <div className="cactions">
            <button type="button" className="cbtn" disabled={saving || !dirty} aria-disabled={saving || !dirty} onClick={saveAnswer} data-testid="save-answer">
              {saving ? "Saving…" : item.answer ? (draft.trim() ? "Save changes" : "Clear answer") : "Save answer"}
            </button>
            {!showUpload && (
              <button type="button" className="linkbtn" onClick={() => setShowUpload(true)}>Or upload a file instead</button>
            )}
          </div>
        </div>
      )}

      {!item.inPerson && showUpload && (
        <>
          <input ref={cam} type="file" accept="image/*" capture="environment" hidden onChange={onFile} />
          <input ref={pick} type="file" accept={ACCEPT} hidden onChange={onFile} data-testid="file-input" />
          <div className="cactions">
            <button type="button" className="cbtn" disabled={busy} aria-disabled={busy} onClick={() => cam.current?.click()}>
              <CameraIcon />{item.files.length ? "Add a photo" : "Take photo"}
            </button>
            <button type="button" className="cbtn alt" disabled={busy} aria-disabled={busy} onClick={() => pick.current?.click()}>
              <FileIcon />{item.files.length ? "Add a file" : "Upload file"}
            </button>
          </div>
        </>
      )}
      {!item.inPerson && !received && !item.dontHave && !busy && (
        <button type="button" className="nothave" onClick={() => dontHave(false)}>I don&apos;t have this</button>
      )}
    </section>
  );
}

function StampFresh({ fresh, date }: { fresh: boolean; date?: string }) {
  return (
    <span className={fresh ? "thud-host" : undefined}>
      <Stamp date={date} />
    </span>
  );
}

export function ClientChecklist({ token, initial, preparerName }: { token: string; initial: CItem[]; preparerName: string }) {
  const [items, setItems] = useState(initial);
  const missing = items.filter((i) => !isReceived(i));
  const update = (next: CItem) => setItems((all) => all.map((i) => (i.id === next.id ? next : i)));

  if (items.length > 0 && missing.length === 0) {
    return (
      <>
        <div className="alldone" role="status" data-testid="all-done">
          <span className="thud-host"><Stamp big label="All received" /></span>
          <h2>You&apos;re done</h2>
          <p style={{ margin: 0 }}>{preparerName} has everything on the list. You can close this page, and the reminders stop now. You can still come back and change an answer or add a file.</p>
        </div>
        {items.map((i) => <Item key={i.id} token={token} item={i} onChange={update} />)}
      </>
    );
  }
  return (
    <>
      <div className="cprog">
        <div className="cprog-top">
          <span data-testid="remaining">{missing.length} of {items.length} still needed</span>
          <small>{items.length - missing.length} done</small>
        </div>
        <div className="meter-bar"><i style={{ width: `${items.length ? ((items.length - missing.length) / items.length) * 100 : 0}%`, transition: "width .4s" }} /></div>
      </div>
      {items.map((i) => <Item key={i.id} token={token} item={i} onChange={update} />)}
    </>
  );
}
