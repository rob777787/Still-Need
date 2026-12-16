import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePreparer } from "@/lib/auth";
import { db } from "@/lib/db";
import { linkUrl, smsText, tokenOf } from "@/lib/links";
import { clientStatus, itemState, STATUS_LABEL } from "@/lib/status";
import { fmtBytes, fmtDate, fmtDateTime } from "@/lib/format";
import { daysUntil, formatDue, MAX_AUTO_REMINDERS } from "@/lib/checklist";
import { ACTIVITY_TEXT } from "@/lib/activity";
import {
  addItemAction,
  archiveAction,
  clearDoesNotHaveAction,
  createLinkAction,
  reminderSettingsAction,
  removeItemAction,
  renameItemAction,
  revokeLinkAction,
  setOverrideAction,
} from "@/app/actions/clients";
import { LinkButtons, ReminderNow, EditClient, ConfirmDelete, CopyAnswer } from "./ClientPanels";
import { KindTag } from "../new/NewClientForm";
import { Stamp, stampDate } from "@/app/components/Logo";

export const dynamic = "force-dynamic";

const ITEM_LABEL = { missing: "Missing", received: "Received", not_needed: "Not needed", in_person: "Received in person" };

export default async function ClientPage({ params }: { params: Promise<{ id: string }> }) {
  const p = await requirePreparer();
  const { id } = await params;
  const c = await db.client.findFirst({
    where: { id, preparerId: p.id }, // ownership enforced in the query
    include: {
      items: { orderBy: { position: "asc" }, include: { files: { orderBy: { createdAt: "asc" } } } },
      links: { where: { revokedAt: null }, orderBy: { createdAt: "desc" }, take: 1 },
      reminders: { orderBy: { sequence: "asc" }, where: { status: "SENT" } },
      activity: { orderBy: { createdAt: "desc" }, take: 100 },
    },
  });
  if (!c) notFound();

  const link = c.links[0];
  let url: string | null = null;
  try {
    url = link ? linkUrl(tokenOf(link)) : null;
  } catch {
    url = null; // APP_SECRET changed since this link was made; revoking issues a fresh one
  }
  const states = c.items.map((i) => itemState(i));
  const missing = states.filter((s) => s === "missing").length;
  const active = states.filter((s) => s !== "not_needed").length;
  const status = clientStatus({ missing, activeItems: active, linkSentAt: link?.sentAt });
  const totalFiles = c.items.reduce((n, i) => n + i.files.length, 0);
  const totalAnswers = c.items.filter((i) => i.answer).length;
  const dueIn = c.dueDate ? daysUntil(c.dueDate) : null;
  const linkReminders = link ? c.reminders.filter((r) => r.linkId === link.id) : [];
  const lastRem = linkReminders.at(-1)?.sentAt ?? null;
  const nextDue =
    link?.sentAt && c.remindersEnabled && c.email && missing > 0 && linkReminders.length < MAX_AUTO_REMINDERS && !c.archivedAt
      ? new Date((lastRem ?? link.sentAt).getTime() + c.reminderGapDays * 86400_000)
      : null;

  const received = active - missing;
  const pct = active ? Math.round((received / active) * 100) : 0;

  const linkCard = (
    <div className="card">
      <h2>Client link</h2>
      {c.archivedAt ? (
        <p className="muted">The link stops working while the client is archived. Unarchive to turn it back on.</p>
      ) : !link ? (
        <>
          <p className="muted">No link yet. Check the list, then create {c.firstName}&apos;s private link. Only someone holding it can see this list.</p>
          <form action={createLinkAction}>
            <input type="hidden" name="clientId" value={c.id} />
            <button className="btn">Create link</button>
          </form>
        </>
      ) : !url ? (
        <div className="error">This link can&apos;t be shown (the server secret changed). Revoke it to issue a new one.
          <form action={revokeLinkAction} style={{ marginTop: 8 }}><input type="hidden" name="clientId" value={c.id} /><button className="btn danger small">Revoke and issue a new link</button></form>
        </div>
      ) : (
        <>
          <input type="text" readOnly value={url!} aria-label="Client link" data-testid="client-link" className="linkbox" />
          <LinkButtons
            clientId={c.id}
            url={url!}
            sms={smsText(c.firstName, p.name, c.project, url!)}
            hasEmail={!!c.email}
            mobile={c.mobile}
          />
          <p className="muted" style={{ fontSize: ".86rem", margin: "12px 0 8px" }}>
            {link.sentAt ? `Sent ${fmtDateTime(link.sentAt)}.` : "Not sent yet. Copying or emailing the link marks it sent."}
          </p>
          <form action={revokeLinkAction}>
            <input type="hidden" name="clientId" value={c.id} />
            <button className="btn danger small">Revoke and issue a new link</button>
          </form>
        </>
      )}
    </div>
  );

  return (
    <>
      <Link className="back" href={c.archivedAt ? "/dashboard?archived=1" : "/dashboard"}>← All clients</Link>

      <div className="folder">
        <div className="folder-tab">{c.lastName}, {c.firstName}</div>
        <div className="folder-body">
          <div className="folder-top">
            <div>
              <h1>{c.firstName} {c.lastName}</h1>
              <div className="folder-meta">
                {c.project && <span><b>{c.project}</b></span>}
                {c.dueDate && (
                  <span className={missing > 0 && dueIn! < 0 ? "late" : undefined}>
                    Needed by {formatDue(c.dueDate)}
                    {missing > 0 && (dueIn === 0 ? " (today)" : dueIn! < 0 ? ` (${-dueIn!} ${dueIn === -1 ? "day" : "days"} late)` : "")}
                  </span>
                )}
                <span>{c.email ?? "No email"}</span>
                <span>{c.mobile ?? "No mobile"}</span>
                {c.archivedAt && <span><b>Archived {fmtDate(c.archivedAt)}</b></span>}
              </div>
            </div>
            <div className="row">
              <span className={`pill ${status}`}>{STATUS_LABEL[status]}</span>
              {totalFiles + totalAnswers > 0 && <a className="btn secondary" href={`/api/clients/${c.id}/zip`}>Download all ({totalFiles + totalAnswers})</a>}
              <form action={archiveAction}>
                <input type="hidden" name="clientId" value={c.id} />
                <input type="hidden" name="archive" value={c.archivedAt ? "0" : "1"} />
                <button className="btn ghost">{c.archivedAt ? "Unarchive" : "Archive"}</button>
              </form>
            </div>
          </div>
          {active > 0 && (
            <div className="folder-progress">
              <div className="meter-bar" style={{ flex: 1 }}><i style={{ width: `${pct}%` }} /></div>
              <span><b>{received} of {active}</b> in{missing > 0 ? `, ${missing} still missing` : ", nothing missing"}</span>
            </div>
          )}
        </div>
      </div>

      <div className="cols">
        <div>
          <div className="card">
            <div className="spread" style={{ marginBottom: 10 }}><h2 style={{ margin: 0 }}>What they owe you</h2><small>{active - missing} of {active} in</small></div>
            {c.items.length === 0 ? (
              <div className="empty" style={{ padding: 16 }}><p>Nothing on this list. Add something below.</p></div>
            ) : (
              <div className="items">
                {c.items.map((item, idx) => {
                  const s = states[idx];
                  const last = item.files.at(-1);
                  return (
                    <div className="item" key={item.id} data-testid="item" data-label={item.label} data-state={s}>
                      <div>
                        <div className="row">
                          <span className="item-name">{item.label}</span>
                          <KindTag kind={item.kind} />
                          {s === "missing" && <span className="flagtab">Missing</span>}
                          {s === "not_needed" && <span className="pill not_needed">Not needed</span>}
                          {item.clientDoesNotHave && s === "missing" && (
                            <span className="pill flag">{c.firstName} says they don&apos;t have this</span>
                          )}
                        </div>
                        {item.answer && (
                          <div className="answer" data-testid="answer">
                            <div className="spread">
                              <small>{c.firstName} wrote{item.answeredAt ? `, ${fmtDateTime(item.answeredAt)}` : ""}</small>
                              <CopyAnswer text={item.answer} />
                            </div>
                            <div className="answer-box">{item.answer}</div>
                          </div>
                        )}
                        {item.files.length > 0 ? (
                          <ul className="files">
                            {item.files.map((f) => (
                              <li key={f.id}>
                                <a href={`/api/files/${f.id}`} target="_blank" rel="noopener noreferrer">{f.originalName}</a>{" "}
                                <small>{fmtBytes(f.sizeBytes)}, {fmtDateTime(f.createdAt)}</small>{" "}
                                <ConfirmDelete fileId={f.id} name={f.originalName} />
                              </li>
                            ))}
                          </ul>
                        ) : s === "missing" ? (
                          <small>{item.kind === "TEXT" ? "No answer yet." : "Nothing uploaded yet."}</small>
                        ) : null}
                        <details style={{ marginTop: 6 }}>
                          <summary>Rename</summary>
                          <form action={renameItemAction} className="row" style={{ marginTop: 6 }}>
                            <input type="hidden" name="itemId" value={item.id} />
                            <input type="text" name="label" defaultValue={item.label} maxLength={100} style={{ maxWidth: 260 }} />
                            <button className="btn small secondary">Save</button>
                          </form>
                        </details>
                      </div>
                      <div className="item-side">
                        {s === "received" && <Stamp date={stampDate(last?.createdAt ?? item.answeredAt ?? undefined)} />}
                        {s === "in_person" && <Stamp label="In person" />}
                        <div className="item-actions">
                          {item.clientDoesNotHave && s === "missing" && (
                            <form action={clearDoesNotHaveAction}>
                              <input type="hidden" name="itemId" value={item.id} />
                              <button className="btn ghost small">Clear flag</button>
                            </form>
                          )}
                          {item.override ? (
                            <form action={setOverrideAction}>
                              <input type="hidden" name="itemId" value={item.id} />
                              <input type="hidden" name="override" value="" />
                              <button className="btn small secondary">Undo</button>
                            </form>
                          ) : (
                            <>
                              {s === "missing" && (
                                <form action={setOverrideAction}>
                                  <input type="hidden" name="itemId" value={item.id} />
                                  <input type="hidden" name="override" value="IN_PERSON" />
                                  <button className="btn small secondary">Received in person</button>
                                </form>
                              )}
                              <form action={setOverrideAction}>
                                <input type="hidden" name="itemId" value={item.id} />
                                <input type="hidden" name="override" value="NOT_NEEDED" />
                                <button className="btn small secondary">Not needed</button>
                              </form>
                            </>
                          )}
                          {item.files.length === 0 && !item.answer && (
                            <form action={removeItemAction}>
                              <input type="hidden" name="itemId" value={item.id} />
                              <button className="btn small danger" aria-label={`Remove ${item.label}`}>Remove</button>
                            </form>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
            <form action={addItemAction} className="addrow">
              <input type="hidden" name="clientId" value={c.id} />
              <input type="text" name="label" placeholder="Add something, like Menu PDF or Team bios" maxLength={100} required aria-label="New item" />
              <select name="kind" aria-label="How they send it" defaultValue="FILE" style={{ width: "auto" }}>
                <option value="FILE">Files</option>
                <option value="TEXT">Typed answer</option>
              </select>
              <button className="btn secondary">Add</button>
            </form>
          </div>

          <div className="card">
            <h2>Activity</h2>
            {c.filesPurgedAt && <div className="notice">Files were deleted automatically on {fmtDate(c.filesPurgedAt)} under your retention setting.</div>}
            {c.activity.length === 0 ? (
              <p className="muted">Nothing yet. Uploads, answers, views, downloads, links and reminders show up here.</p>
            ) : (
              <details>
                <summary>{c.activity.length} event{c.activity.length === 1 ? "" : "s"}, latest {fmtDateTime(c.activity[0].createdAt)}</summary>
                <table style={{ marginTop: 8 }} data-testid="activity">
                  <tbody>
                    {c.activity.map((e) => (
                      <tr key={e.id}>
                        <td style={{ whiteSpace: "nowrap", width: 1 }}><small>{fmtDateTime(e.createdAt)}</small></td>
                        <td>{ACTIVITY_TEXT[e.kind]}{e.detail ? `: ${e.detail}` : ""}</td>
                        <td className="hide-sm"><small>{e.actor === "client" ? c.firstName : e.actor === "system" ? "Still Need" : "You"}</small></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </details>
            )}
          </div>
        </div>

        <div>
          {linkCard}

          <div className="card">
            <h2>Reminders</h2>
            <p className="muted" style={{ fontSize: ".92rem" }}>
              While anything is missing, {c.firstName} gets an email every {c.reminderGapDays} day{c.reminderGapDays === 1 ? "" : "s"}, up to {MAX_AUTO_REMINDERS} times. They stop the moment the list is complete.
            </p>
            {!c.email && <div className="notice" style={{ background: "var(--amber-bg)", color: "#6f4300", borderColor: "var(--amber)" }}>No email on file, so no reminders go out. Use Copy text to send the link yourself.</div>}
            <form action={reminderSettingsAction}>
              <input type="hidden" name="clientId" value={c.id} />
              <div className="row">
                <label style={{ fontWeight: 600, display: "flex", gap: 8, alignItems: "center", margin: 0 }}>
                  <input type="checkbox" name="enabled" defaultChecked={c.remindersEnabled} /> Reminders on
                </label>
                <label style={{ fontWeight: 400, display: "flex", gap: 6, alignItems: "center", margin: 0 }}>
                  every
                  <input type="number" name="gap" min={1} max={30} defaultValue={c.reminderGapDays} style={{ width: 64 }} />
                  days
                </label>
                <button className="btn small secondary">Save</button>
              </div>
            </form>
            <dl className="kv">
              <dt>Sent</dt><dd>{link ? `${linkReminders.length} of ${MAX_AUTO_REMINDERS}` : "No link yet"}</dd>
              {lastRem && <><dt>Last</dt><dd>{fmtDateTime(lastRem)}</dd></>}
              <dt>Next</dt><dd>{nextDue ? fmtDate(nextDue) : missing === 0 && active > 0 ? "None, the list is complete" : "Not scheduled"}</dd>
            </dl>
            {link && c.email && missing > 0 && !c.archivedAt && <ReminderNow clientId={c.id} />}
          </div>

          <div className="card">
            <details>
              <summary>Edit client details</summary>
              <EditClient client={{ id: c.id, firstName: c.firstName, lastName: c.lastName, email: c.email ?? "", mobile: c.mobile ?? "", project: c.project ?? "", dueDate: c.dueDate ? c.dueDate.toISOString().slice(0, 10) : "" }} />
            </details>
          </div>
        </div>
      </div>
    </>
  );
}
