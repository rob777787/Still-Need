"use client";

import { useEffect, useRef, useState } from "react";
import { Stamp } from "@/app/components/Logo";

type Row = { label: string; files: string[]; at: string | null; dontHave: boolean };
type Log = { id: number; time: string; text: string; tone?: "good" | "flag" };

const START: Row[] = [
  { label: "W-2", files: ["W2-Acme-Corp.pdf"], at: "FEB 3", dontHave: false },
  { label: "1099-INT", files: [], at: null, dontHave: false },
  { label: "1098 mortgage interest", files: [], at: null, dontHave: false },
  { label: "Photo ID", files: [], at: null, dontHave: false },
];
const SAMPLES: Record<string, string> = { "1099-INT": "1099-INT-chase.pdf", "1098 mortgage interest": "IMG_2240.heic", "Photo ID": "license.jpg", "W-2": "IMG_2231.jpg" };

const clock = () => new Date().toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
const today = () => new Date().toLocaleDateString("en-US", { month: "short", day: "numeric" }).toUpperCase();
/** Show a file name the way the real app stores it: plain characters only, never longer than 60. */
const tidy = (name: string) => name.replace(/[^\p{L}\p{N} ._()-]/gu, "").trim().slice(0, 60) || "upload.jpg";

const CameraIcon = () => (
  <svg width="20" height="18" viewBox="0 0 22 20" aria-hidden><path d="M2 6.5A2 2 0 0 1 4 4.5h3l1.6-2.5h4.8L15 4.5h3a2 2 0 0 1 2 2V16a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" /><circle cx="11" cy="11" r="3.6" fill="none" stroke="currentColor" strokeWidth="1.8" /></svg>
);

function PhoneItem({ row, onFile, onDontHave }: { row: Row; onFile: (name: string) => void; onDontHave: (v: boolean) => void }) {
  const cam = useRef<HTMLInputElement>(null);
  const pick = useRef<HTMLInputElement>(null);
  const [pct, setPct] = useState<number | null>(null);
  const done = row.files.length > 0;

  function fakeUpload(name: string) {
    // A short pretend progress bar, so it feels like the real thing. Nothing is sent anywhere.
    setPct(0);
    let p = 0;
    const t = setInterval(() => {
      p = Math.min(100, p + 18 + Math.random() * 14);
      setPct(Math.round(p));
      if (p >= 100) {
        clearInterval(t);
        setTimeout(() => { setPct(null); onFile(name); }, 220);
      }
    }, 120);
  }
  function chosen(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (f) fakeUpload(tidy(f.name));
  }

  return (
    <section className={`citem${done ? " done" : ""}`} data-testid="demo-citem" data-label={row.label}>
      <div className="citem-head">
        <h2>{row.label}</h2>
        {done && <span className="thud-host"><Stamp date={row.at ?? undefined} /></span>}
      </div>
      {done && <ul className="cfiles">{row.files.map((f, i) => <li key={i}>{f}</li>)}</ul>}
      {!done && row.dontHave && pct === null && (
        <div className="cmsg info">You said you don&apos;t have this. We let Dana know. <button className="linkbtn" onClick={() => onDontHave(false)}>Undo</button></div>
      )}
      {pct !== null && (
        <div aria-live="polite">
          <div className="progress"><div style={{ width: `${pct}%` }} /></div>
          <div className="muted demo-up">Uploading… {pct}%</div>
        </div>
      )}
      <input ref={cam} type="file" accept="image/*" capture="environment" hidden onChange={chosen} />
      <input ref={pick} type="file" accept="image/*,application/pdf" hidden onChange={chosen} />
      <div className="cactions">
        <button type="button" className="cbtn" disabled={pct !== null} onClick={() => cam.current?.click()}><CameraIcon />{done ? "Add a photo" : "Take photo"}</button>
        <button type="button" className="cbtn alt" disabled={pct !== null} onClick={() => pick.current?.click()}>{done ? "Add a file" : "Upload file"}</button>
      </div>
      {pct === null && (
        <div className="demo-sub">
          <button type="button" className="linkbtn" onClick={() => fakeUpload(SAMPLES[row.label] ?? "IMG_0412.jpg")} data-testid="demo-sample">Use a sample</button>
          {!done && !row.dontHave && <button type="button" className="linkbtn" onClick={() => onDontHave(true)}>I don&apos;t have this</button>}
        </div>
      )}
    </section>
  );
}

/** The whole product in one screen: the client's phone on the left, the preparer's folder on the right. All state lives in this component. */
export function DemoPlayground() {
  const [rows, setRows] = useState<Row[]>(START);
  const [log, setLog] = useState<Log[]>([]);
  const [toast, setToast] = useState<string | null>(null);
  const [fresh, setFresh] = useState<string | null>(null);
  const n = useRef(0);
  const missing = rows.filter((r) => r.files.length === 0).length;
  const complete = missing === 0;

  const screen = useRef<HTMLDivElement>(null);

  const add = (text: string, tone?: Log["tone"]) => setLog((l) => [{ id: ++n.current, time: clock(), text, tone }, ...l].slice(0, 8));

  useEffect(() => {
    if (!fresh) return;
    const t = setTimeout(() => setFresh(null), 1400);
    return () => clearTimeout(t);
  }, [fresh]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(t);
  }, [toast]);

  const wasComplete = useRef(false);
  useEffect(() => {
    // The moment the list is finished: show Maria her "You're done" stamp, stop reminders, email Dana.
    if (complete && !wasComplete.current) {
      const t = setTimeout(() => screen.current?.scrollTo({ top: 0 }), 80);
      add("Folder complete. Reminders stopped.", "good");
      setToast("Email to you: “Maria Lopez sent everything.”");
      wasComplete.current = true;
      return () => clearTimeout(t);
    }
    if (!complete) wasComplete.current = false;
  }, [complete]);

  function received(label: string, name: string) {
    setRows((all) => all.map((r) => (r.label === label ? { ...r, files: [...r.files, name], at: r.at ?? today(), dontHave: false } : r)));
    setFresh(label);
    add(`Maria uploaded ${label}: ${name}`);
  }
  function dontHave(label: string, v: boolean) {
    setRows((all) => all.map((r) => (r.label === label ? { ...r, dontHave: v } : r)));
    if (v) add(`Maria says she doesn't have ${label}`, "flag");
  }
  function reset() {
    setRows(START);
    setLog([]);
    setToast(null);
  }

  return (
    <section className="demo">
      <div className="mk-wrap demo-in">
        <div className="demo-col">
          <div className="demo-label"><b>Maria&apos;s phone</b><span>What your client sees</span></div>
          <div className="demo-phone">
            <div className="demo-screen cbody" ref={screen}>
              <header className="letterhead">
                <div className="letterhead-from">Document request from</div>
                <div className="letterhead-name">Dana Reyes, EA</div>
              </header>
              <div className="demo-page">
                <h1 className="demo-hi">Hi Maria</h1>
                <p className="from">To finish your <b>2026</b> taxes, <b>Dana Reyes, EA</b> still needs the documents below.</p>
                {complete ? (
                  <div className="alldone" role="status" data-testid="demo-done">
                    <span className="thud-host"><Stamp big label="All received" /></span>
                    <h2>You&apos;re done</h2>
                    <p style={{ margin: 0 }}>Dana has everything. The reminders stop now. Thank you!</p>
                  </div>
                ) : (
                  <div className="cprog">
                    <div className="cprog-top"><span>{missing} of {rows.length} still needed</span><small>{rows.length - missing} done</small></div>
                    <div className="meter-bar"><i style={{ width: `${((rows.length - missing) / rows.length) * 100}%`, transition: "width .4s" }} /></div>
                  </div>
                )}
                {rows.map((r) => (
                  <PhoneItem key={r.label} row={r} onFile={(name) => received(r.label, name)} onDontHave={(v) => dontHave(r.label, v)} />
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="demo-col demo-desk">
          <div className="demo-label"><b>Your screen</b><span>What you see, as it happens</span></div>
          <div className="folder demo-folder">
            <div className="folder-tab">Lopez, Maria</div>
            <div className="folder-body">
              <div className="folder-top">
                <div>
                  <h2 className="demo-fname">Maria Lopez</h2>
                  <div className="folder-meta"><span>Tax year 2026</span><span>Link sent today</span></div>
                </div>
                <span className={`pill ${complete ? "complete" : "waiting"}`} data-testid="demo-status">{complete ? "Complete" : "Waiting"}</span>
              </div>
              <div className="folder-progress">
                <div className="meter-bar" style={{ flex: 1 }}><i style={{ width: `${((rows.length - missing) / rows.length) * 100}%`, transition: "width .4s" }} /></div>
                <span><b>{rows.length - missing} of {rows.length}</b> in{missing ? `, ${missing} missing` : ""}</span>
              </div>
            </div>
          </div>
          <div className="card demo-items">
            <div className="items">
              {rows.map((r) => {
                const done = r.files.length > 0;
                return (
                  <div className={`item${fresh === r.label ? " demo-flash" : ""}`} key={r.label} data-testid="demo-row" data-label={r.label} data-state={done ? "received" : "missing"}>
                    <div>
                      <div className="row">
                        <span className="item-name">{r.label}</span>
                        {!done && <span className="flagtab">Missing</span>}
                        {!done && r.dontHave && <span className="pill flag">Maria says she doesn&apos;t have this</span>}
                      </div>
                      <small className="muted">{done ? r.files.join(", ") : "Nothing uploaded yet."}</small>
                    </div>
                    <div className="item-side">{done && <span className={fresh === r.label ? "thud-host" : undefined}><Stamp date={r.at ?? undefined} /></span>}</div>
                  </div>
                );
              })}
            </div>
          </div>
          <div className="card demo-log">
            <div className="spread">
              <h3>Activity</h3>
              <small className="muted">{complete ? "Reminders: stopped, list complete" : "Next reminder: in 3 days, automatically"}</small>
            </div>
            {log.length === 0 ? (
              <p className="muted demo-empty">Nothing yet. Send Maria a document on the left.</p>
            ) : (
              <ul>
                {log.map((e) => (
                  <li key={e.id} className={e.tone}><small>{e.time}</small>{e.text}</li>
                ))}
              </ul>
            )}
            <button type="button" className="btn ghost small" onClick={reset}>Start over</button>
          </div>
        </div>
      </div>
      {toast && <div className="demo-toast" role="status">{toast}</div>}
      <div className="demo-mini" aria-hidden>
        <span className={`pill ${complete ? "complete" : "waiting"}`}>{complete ? "Complete" : "Waiting"}</span>
        <span><b>Dana sees:</b> {rows.length - missing} of {rows.length} in{log[0] ? `. ${log[0].text}` : ""}</span>
      </div>
    </section>
  );
}
