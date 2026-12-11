import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePreparer } from "@/lib/auth";
import { db } from "@/lib/db";
import { linkUrl, smsText, tokenOf } from "@/lib/links";
import { clientStatus, itemState, STATUS_LABEL } from "@/lib/status";
import { fmtBytes, fmtDate, fmtDateTime } from "@/lib/format";
import { MAX_AUTO_REMINDERS } from "@/lib/checklist";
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
import { LinkButtons, ReminderNow, EditClient, ConfirmDelete } from "./ClientPanels";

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
  const linkReminders = link ? c.reminders.filter((r) => r.linkId === link.id) : [];
  const lastRem = linkReminders.at(-1)?.sentAt ?? null;
  const nextDue =
    link?.sentAt && c.remindersEnabled && c.email && missing > 0 && linkReminders.length < MAX_AUTO_REMINDERS && !c.archivedAt
      ? new Date((lastRem ?? link.sentAt).getTime() + c.reminderGapDays * 86400_000)
      : null;

  return (
    <>
      <p><Link href={`/dashboard?year=${c.taxYear}${c.archivedAt ? "&archived=1" : ""}`}>← Clients</Link></p>
      <div className="spread" style={{ marginBottom: 14 }}>
        <div>
          <h1 style={{ marginBottom: 2 }}>
            {c.firstName} {c.lastName} <span className={`pill ${status}`} style={{ verticalAlign: "middle" }}>{STATUS_LABEL[status]}</span>
          </h1>
          <div className="muted">
            Tax year {c.taxYear} · {c.email ?? "no email"} · {c.mobile ?? "no mobile"}
            {c.archivedAt && <> · <b>Archived {fmtDate(c.archivedAt)}</b></>}
          </div>
        </div>
        <div className="row">
          {totalFiles > 0 && <a className="btn secondary" href={`/api/clients/${c.id}/zip`}>Download all ({totalFiles})</a>}
          <form action={archiveAction}>
            <input type="hidden" name="clientId" value={c.id} />
            <input type="hidden" name="archive" value={c.archivedAt ? "0" : "1"} />
            <button className="btn ghost">{c.archivedAt ? "Unarchive" : "Archive"}</button>
          </form>
        </div>
      </div>

      {/* ---- Link ---- */}
      <div className="card">
        <h2>Client link</h2>
        {c.archivedAt ? (
          <p className="muted">The link stops working while the client is archived. Unarchive to turn it back on.</p>
        ) : !link ? (
          <div className="empty" style={{ padding: 16 }}>
            <p>No link yet. Check the list below, then create the private link for {c.firstName}.</p>
            <form action={createLinkAction}>
              <input type="hidden" name="clientId" value={c.id} />
              <button className="btn">Create link</button>
            </form>
          </div>
        ) : !url ? (
          <div className="error">This link can&apos;t be shown (the server secret changed). Revoke it to issue a new one.
            <form action={revokeLinkAction} style={{ marginTop: 8 }}><input type="hidden" name="clientId" value={c.id} /><button className="btn danger small">Revoke and issue a new link</button></form>
          </div>
        ) : (
          <>
            <input type="text" readOnly value={url!} aria-label="Client link" data-testid="client-link" style={{ fontFamily: "ui-monospace, monospace", fontSize: ".85rem" }} />
            <LinkButtons
              clientId={c.id}
              url={url!}
              sms={smsText(c.firstName, p.name, c.taxYear, url!)}
              hasEmail={!!c.email}
              mobile={c.mobile}
            />
            <div className="spread" style={{ marginTop: 10 }}>
              <small>{link.sentAt ? `Sent ${fmtDateTime(link.sentAt)}` : "Not sent yet. Copying or emailing the link marks it sent."}</small>
              <form action={revokeLinkAction}>
                <input type="hidden" name="clientId" value={c.id} />
                <button className="btn danger small">Revoke and issue a new link</button>
              </form>
            </div>
          </>
        )}
      </div>

      {/* ---- Checklist ---- */}
      <div className="card">
        <div className="spread"><h2>Documents</h2><small>{active - missing} of {active} in</small></div>
        {c.items.length === 0 ? (
          <div className="empty" style={{ padding: 16 }}><p>No documents on this list. Add one below.</p></div>
        ) : (
          <div className="items">
            {c.items.map((item, idx) => {
              const s = states[idx];
              return (
                <div className="item" key={item.id} data-testid="item" data-label={item.label} data-state={s}>
                  <div>
                    <div className="row">
                      <b>{item.label}</b>
                      <span className={`pill ${s}`}>{ITEM_LABEL[s]}{item.files.length > 0 ? ` · ${item.files.length} file${item.files.length === 1 ? "" : "s"}` : ""}</span>
                      {item.clientDoesNotHave && s === "missing" && (
                        <span className="pill flag">Client says they don&apos;t have this</span>
                      )}
                    </div>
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
                      <small>No files yet.</small>
                    ) : null}
                    <details style={{ marginTop: 4 }}>
                      <summary>Rename</summary>
                      <form action={renameItemAction} className="row" style={{ marginTop: 6 }}>
                        <input type="hidden" name="itemId" value={item.id} />
                        <input type="text" name="label" defaultValue={item.label} maxLength={100} style={{ maxWidth: 260 }} />
                        <button className="btn small secondary">Save</button>
                      </form>
                    </details>
                  </div>
                  <div className="row" style={{ justifyContent: "flex-end", alignSelf: "start" }}>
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
                    {item.files.length === 0 && (
                      <form action={removeItemAction}>
                        <input type="hidden" name="itemId" value={item.id} />
                        <button className="btn small danger" aria-label={`Remove ${item.label}`}>Remove</button>
                      </form>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
        <form action={addItemAction} className="row" style={{ marginTop: 12 }}>
          <input type="hidden" name="clientId" value={c.id} />
          <input type="text" name="label" placeholder="Add a document, e.g. 1099-G" maxLength={100} required style={{ maxWidth: 320 }} />
          <button className="btn secondary">Add</button>
        </form>
      </div>

      {/* ---- Reminders ---- */}
      <div className="card">
        <h2>Reminders</h2>
        <p className="muted">
          Rule: once the link is sent, if anything is still missing, {c.firstName} gets an email every {c.reminderGapDays} day
          {c.reminderGapDays === 1 ? "" : "s"}, up to {MAX_AUTO_REMINDERS} times. Reminders stop when nothing is missing, when the link is revoked, or when you turn them off.
        </p>
        {!c.email && <div className="notice" style={{ background: "var(--warn-bg)", color: "var(--warn)" }}>No email on file, so no reminders go out. Use Copy text to send the link yourself.</div>}
        <form action={reminderSettingsAction} className="row">
          <input type="hidden" name="clientId" value={c.id} />
          <label style={{ fontWeight: 400, display: "flex", gap: 6, alignItems: "center", margin: 0 }}>
            <input type="checkbox" name="enabled" defaultChecked={c.remindersEnabled} /> Reminders on
          </label>
          <label style={{ fontWeight: 400, display: "flex", gap: 6, alignItems: "center", margin: 0 }}>
            every
            <input type="number" name="gap" min={1} max={30} defaultValue={c.reminderGapDays} style={{ width: 70 }} />
            days
          </label>
          <button className="btn small secondary">Save</button>
        </form>
        <div style={{ marginTop: 12 }}>
          <small>
            {link ? `${linkReminders.length} of ${MAX_AUTO_REMINDERS} sent for this link` : "No link yet"}
            {lastRem && ` · last ${fmtDateTime(lastRem)}`}
            {nextDue ? ` · next ${fmtDate(nextDue)}` : missing === 0 && active > 0 ? " · list is complete, no more reminders" : ""}
          </small>
        </div>
        {link && c.email && missing > 0 && !c.archivedAt && <ReminderNow clientId={c.id} />}
      </div>

      {/* ---- Activity ---- */}
      <div className="card">
        <h2>Activity</h2>
        {c.filesPurgedAt && <div className="notice">Files were deleted automatically on {fmtDate(c.filesPurgedAt)} under your retention setting.</div>}
        {c.activity.length === 0 ? (
          <p className="muted">Nothing yet. Uploads, views, downloads, links and reminders show up here.</p>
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

      {/* ---- Details ---- */}
      <div className="card">
        <details>
          <summary>Edit client details</summary>
          <EditClient client={{ id: c.id, firstName: c.firstName, lastName: c.lastName, email: c.email ?? "", mobile: c.mobile ?? "", taxYear: c.taxYear }} />
        </details>
      </div>
    </>
  );
}
