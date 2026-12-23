"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { draftAction, saveDraftAction, sendToContractorAction } from "@/app/actions/jobs";
import { checkProposal, maxDeposit, money, toCents, totalOf, usualPayments, type Proposal } from "@/lib/proposal";

/** Money box that keeps what was typed and reports whole cents. An unreadable price counts as none. */
function Money({ cents, onChange, label }: { cents: number; onChange: (c: number) => void; label: string }) {
  const show = (c: number) => (c ? (c % 100 ? (c / 100).toFixed(2) : String(c / 100)) : "");
  const [text, setText] = useState(show(cents));
  const [last, setLast] = useState(cents);
  if (cents !== last) {
    // Changed from outside, such as by a new draft.
    setLast(cents);
    if ((toCents(text) ?? 0) !== cents) setText(show(cents));
  }
  return <input className="amt" type="text" inputMode="decimal" aria-label={label} placeholder="Price" value={text} onChange={(e) => { setText(e.target.value); onChange(toCents(e.target.value) ?? 0); }} />;
}

function Lines({ label, name, lines, max, onChange }: { label: string; name: string; lines: string[]; max: number; onChange: (l: string[]) => void }) {
  return (
    <div>
      <h2>{label}</h2>
      {lines.map((t, i) => (
        <div className="one" key={i}>
          <input type="text" aria-label={`${label} ${i + 1}`} name={`${name}${i}`} value={t} maxLength={120} onChange={(e) => onChange(lines.map((x, n) => (n === i ? e.target.value : x)))} />
          <button type="button" className="linkbtn" onClick={() => onChange(lines.filter((_, n) => n !== i))}>Remove</button>
        </div>
      ))}
      {lines.length < max && <button type="button" className="linkbtn" onClick={() => onChange([...lines, ""])}>Add a line</button>}
    </div>
  );
}

export function Editor({ jobId, initial, notes, license, canDraft, hasPhotos, sentBefore }: {
  jobId: string; initial: Proposal; notes: string; license: string | null; canDraft: boolean; hasPhotos: boolean; sentBefore: boolean;
}) {
  const router = useRouter();
  const [p, setP] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [round, setRound] = useState(0); // remakes the boxes when a draft replaces everything
  const [questions, setQuestions] = useState<string[]>([]);
  const [msg, setMsg] = useState<{ bad: boolean; text: string } | null>(null);
  const [busy, start] = useTransition();
  const set = (x: Partial<Proposal>) => { setP((v) => ({ ...v, ...x })); setMsg(null); };
  const total = totalOf(p);
  const { stop, look } = checkProposal(p, notes, license);
  const dirty = JSON.stringify(p) !== JSON.stringify(saved);

  const run = (send: boolean) => start(async () => {
    const r = await (send ? sendToContractorAction : saveDraftAction)(jobId, p).catch(() => ({ error: "No connection. Your changes are still on this page." }));
    if (r.error) return setMsg({ bad: true, text: r.error });
    setSaved(p);
    setMsg({ bad: false, text: send ? "Sent. The contractor has an email." : "Saved." });
    router.refresh();
  });
  const draft = () => start(async () => {
    const r = await draftAction(jobId).catch(() => ({ error: "The draft didn't come through. Try again." }));
    if ("error" in r) return setMsg({ bad: true, text: r.error });
    setP(r.proposal);
    setQuestions(r.questions);
    setRound((n) => n + 1);
    setMsg({ bad: false, text: "Drafted from their notes. Check every number against the left side." });
  });
  const item = (i: number, x: Partial<Proposal["items"][number]>) => set({ items: p.items.map((y, n) => (n === i ? { ...y, ...x } : y)) });
  const pay = (i: number, x: Partial<Proposal["payments"][number]>) => set({ payments: p.payments.map((y, n) => (n === i ? { ...y, ...x } : y)) });

  return (
    <div key={round}>
      {canDraft && (
        <div className="card spread">
          <span>Start from a draft of their notes, then fix it here.</span>
          <button className="btn secondary" onClick={draft} disabled={busy}>{busy ? "Working…" : "Draft it"}</button>
        </div>
      )}
      {questions.length > 0 && <div className="card"><h2>Ask the contractor</h2><ul className="checks">{questions.map((q, i) => <li key={i}>{q}</li>)}</ul></div>}
      <div className="card">
        <div className="field"><label htmlFor="title">Title</label><input id="title" type="text" value={p.title} maxLength={80} placeholder="Exterior repaint proposal" onChange={(e) => set({ title: e.target.value })} /></div>
        <div className="grid2">
          <div className="field"><label htmlFor="cust">Customer</label><input id="cust" type="text" value={p.customerName} maxLength={80} onChange={(e) => set({ customerName: e.target.value })} /></div>
          <div className="field"><label htmlFor="addr">Address</label><input id="addr" type="text" value={p.address} maxLength={160} onChange={(e) => set({ address: e.target.value })} /></div>
          <div className="field"><label htmlFor="date">Proposal date</label><input id="date" type="date" value={p.date} onChange={(e) => set({ date: e.target.value })} /></div>
          <div className="field"><label htmlFor="thru">Price good through</label><input id="thru" type="date" value={p.goodThrough} onChange={(e) => set({ goodThrough: e.target.value })} /></div>
        </div>
        <h2>What they will do</h2>
        <div className="lines">
          {p.items.map((x, i) => (
            <div className="line" key={i}>
              <input type="text" aria-label={`Line ${i + 1} name`} placeholder="Wash and prep" value={x.name} maxLength={80} onChange={(e) => item(i, { name: e.target.value })} />
              <Money label={`Line ${i + 1} price`} cents={x.cents} onChange={(cents) => item(i, { cents })} />
              <button type="button" className="linkbtn" onClick={() => set({ items: p.items.filter((_, n) => n !== i) })}>Remove</button>
              <input className="wide" type="text" aria-label={`Line ${i + 1} detail`} placeholder="What that covers" value={x.detail} maxLength={220} onChange={(e) => item(i, { detail: e.target.value })} />
            </div>
          ))}
        </div>
        <div className="spread" style={{ marginTop: 12 }}>
          {p.items.length < 14 ? <button type="button" className="linkbtn" onClick={() => set({ items: [...p.items, { name: "", detail: "", cents: 0 }] })}>Add a line</button> : <span />}
          <span className="tot" data-testid="total">Total {money(total)}</span>
        </div>
      </div>
      <div className="card"><div className="grid2" style={{ gap: 24 }}>
        <Lines label="How long it takes" name="time" lines={p.time} max={6} onChange={(time) => set({ time })} />
        <Lines label="Not included" name="excluded" lines={p.excluded} max={8} onChange={(excluded) => set({ excluded })} />
      </div></div>
      <div className="card">
        <h2>When the customer pays</h2>
        <div className="lines">
          {p.payments.map((x, i) => (
            <div className="line" key={i}>
              <input type="text" aria-label={`Payment ${i + 1} name`} value={x.name} maxLength={60} onChange={(e) => pay(i, { name: e.target.value })} />
              <Money label={`Payment ${i + 1} amount`} cents={x.cents} onChange={(cents) => pay(i, { cents })} />
              <button type="button" className="linkbtn" onClick={() => set({ payments: p.payments.filter((_, n) => n !== i) })}>Remove</button>
              <input className="wide" type="text" aria-label={`Payment ${i + 1} when`} placeholder="When it's due" value={x.when} maxLength={120} onChange={(e) => pay(i, { when: e.target.value })} />
            </div>
          ))}
        </div>
        <div className="row" style={{ marginTop: 12 }}>
          <button type="button" className="btn secondary small" disabled={!total} onClick={() => { set({ payments: usualPayments(total) }); }}>Fill in the usual two payments</button>
          {p.payments.length < 5 && <button type="button" className="linkbtn" onClick={() => set({ payments: [...p.payments, { name: "", when: "", cents: 0 }] })}>Add a payment</button>}
        </div>
        {total > 0 && <p className="hint">The most California allows as a deposit on this price is {money(maxDeposit(total))}.</p>}
        {hasPhotos && <label className="check" style={{ marginTop: 14 }}><input type="checkbox" checked={p.showPhotos} onChange={(e) => set({ showPhotos: e.target.checked })} />Add their photos as a second page</label>}
      </div>
      <div className="card" data-testid="checks">
        <h2>{stop.length ? "Fix before sending" : look.length ? "Look at these again" : "The numbers add up"}</h2>
        {stop.length > 0 && <ul className="checks stop">{stop.map((t) => <li key={t}>{t}</li>)}</ul>}
        {look.length > 0 && <ul className="checks" style={{ marginTop: stop.length ? 10 : 0 }}>{look.map((t) => <li key={t}>{t}</li>)}</ul>}
        {!stop.length && !look.length && <p style={{ margin: 0 }}>Every price is in their notes, and the payments match the total. Read it once more against the left side.</p>}
      </div>
      <div className="actions">
        {msg && <div className={msg.bad ? "error" : "notice"} role={msg.bad ? "alert" : "status"}>{msg.text}</div>}
        <div className="row">
          <button className="btn" disabled={busy || stop.length > 0} onClick={() => run(true)}>{sentBefore ? "Send the new version" : "Send to contractor"}</button>
          <button className="btn secondary" disabled={busy || !dirty} onClick={() => run(false)}>Save</button>
          {!dirty && p.title && <a href={`/api/jobs/${jobId}/pdf?draft=1`} target="_blank" rel="noreferrer">See the PDF</a>}
          {dirty && <span className="muted">Save to see the PDF</span>}
        </div>
      </div>
    </div>
  );
}
