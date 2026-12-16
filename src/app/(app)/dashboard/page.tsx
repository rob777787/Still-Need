import Link from "next/link";
import { requirePreparer } from "@/lib/auth";
import { db } from "@/lib/db";
import { daysUntil, formatDue, OVERDUE_AFTER_DAYS } from "@/lib/checklist";
import { clientStatus, itemState, STATUS_LABEL, type ClientStatus } from "@/lib/status";
import { fmtDate } from "@/lib/format";
import { unsentClients } from "@/lib/bulk";
import { SendAllLinks } from "./BulkTools";

export const dynamic = "force-dynamic";
export const metadata = { title: "Clients" };

const ORDER: Record<ClientStatus, number> = { overdue: 0, waiting: 1, not_sent: 2, complete: 3 };
const plural = (n: number, one: string, many = one + "s") => `${n} ${n === 1 ? one : many}`;

const dueText = (days: number) => (days === 0 ? "due today" : days > 0 ? `in ${days} ${days === 1 ? "day" : "days"}` : `${-days} ${days === -1 ? "day" : "days"} late`);

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ archived?: string }> }) {
  const p = await requirePreparer();
  const sp = await searchParams;
  const showArchived = sp.archived === "1";

  const clients = await db.client.findMany({
    where: { preparerId: p.id, archivedAt: showArchived ? { not: null } : null },
    include: {
      items: { select: { override: true, answer: true, answeredAt: true, _count: { select: { files: true } } } },
      links: { where: { revokedAt: null }, take: 1, orderBy: { createdAt: "desc" } },
      files: { select: { createdAt: true }, orderBy: { createdAt: "desc" }, take: 1 },
      reminders: { where: { status: "SENT" }, select: { sentAt: true }, orderBy: { sentAt: "desc" }, take: 1 },
    },
  });

  const rows = clients
    .map((c) => {
      const states = c.items.map(itemState);
      const received = states.filter((s) => s === "received" || s === "in_person").length;
      const missing = states.filter((s) => s === "missing").length;
      const active = states.filter((s) => s !== "not_needed").length;
      const status = clientStatus({ missing, activeItems: active, linkSentAt: c.links[0]?.sentAt });
      const answered = c.items.map((i) => i.answeredAt).filter((d): d is Date => !!d);
      const lastIn = [c.files[0]?.createdAt, ...answered].filter((d): d is Date => !!d).sort((a, b) => b.getTime() - a.getTime())[0];
      return { c, received, missing, active, status, lastIn, lastReminder: c.reminders[0]?.sentAt };
    })
    .sort(
      (a, b) =>
        ORDER[a.status] - ORDER[b.status] ||
        (a.c.dueDate?.getTime() ?? Infinity) - (b.c.dueDate?.getTime() ?? Infinity) ||
        a.c.lastName.localeCompare(b.c.lastName),
    );

  const docsOut = rows.reduce((n, r) => n + r.missing, 0);
  const owing = rows.filter((r) => r.missing > 0).length;
  const overdue = rows.filter((r) => r.status === "overdue").length;
  const notSent = rows.filter((r) => r.status === "not_sent").length;
  const done = rows.filter((r) => r.status === "complete").length;
  // The soonest content date among clients who still owe something.
  const next = rows.filter((r) => r.missing > 0 && r.c.dueDate).sort((a, b) => a.c.dueDate!.getTime() - b.c.dueDate!.getTime())[0];
  const nextDays = next ? daysUntil(next.c.dueDate!) : 0;
  const unsent = showArchived ? [] : await unsentClients(p.id);
  const firstName = p.name.split(/[\s,]/)[0];

  let summary: React.ReactNode;
  if (showArchived) summary = <>Archived clients stay here, and their files and answers stay downloadable.</>;
  else if (rows.length === 0) summary = <>Add your first client and send them a link. It takes about two minutes.</>;
  else if (docsOut === 0) summary = <>Every client has sent everything. Nothing left to chase.</>;
  else
    summary = (
      <>
        You&apos;re waiting on <b>{plural(docsOut, "item")}</b> from <b>{plural(owing, "client")}</b>.
        {overdue > 0 && <> <b>{overdue}</b> {overdue === 1 ? "is" : "are"} overdue.</>}
        {notSent > 0 && <> {plural(notSent, "client")} still {notSent === 1 ? "needs" : "need"} a link.</>}
        {done > 0 && <> {done} {done === 1 ? "has" : "have"} sent everything.</>}
      </>
    );

  return (
    <>
      <div className="dash-head">
        <div>
          <h1>{showArchived ? "Archived clients" : rows.length === 0 ? `Welcome, ${firstName}` : "Clients"}</h1>
          <p className="dash-sum">{summary}</p>
        </div>
        {!showArchived && next && (
          <Link href={`/clients/${next.c.id}`} className={`countdown${nextDays < 0 ? " late" : ""}`} title="The soonest content date among clients who still owe you something">
            <b>{Math.abs(nextDays)}</b>
            <span>
              {nextDays === 0 ? "Due today: " : nextDays > 0 ? `${nextDays === 1 ? "day" : "days"} until ` : `${nextDays === -1 ? "day" : "days"} past `}
              {next.c.firstName} {next.c.lastName}&apos;s content date
            </span>
          </Link>
        )}
      </div>

      {!p.totpEnabledAt && (
        <div className="notice" style={{ background: "var(--amber-bg)", color: "#6f4300", borderColor: "var(--amber)" }}>
          <b>Turn on two-step login.</b> It keeps anyone who learns your password away from your clients&apos; files.{" "}
          <Link href="/settings#two-step" style={{ color: "inherit", fontWeight: 700 }}>Turn it on in Settings</Link>
        </div>
      )}

      <div className="dash-tools">
        <span className="grow" />
        <Link className="btn ghost small" href={showArchived ? "/dashboard" : "/dashboard?archived=1"}>
          {showArchived ? "Back to active clients" : "Archived clients"}
        </Link>
        {!showArchived && <Link className="btn secondary" href="/clients/import">Import</Link>}
        {!showArchived && <Link className="btn" href="/clients/new">Add client</Link>}
      </div>

      {!showArchived && <SendAllLinks count={unsent.length} names={unsent.slice(0, 3).map((c) => `${c.firstName} ${c.lastName}`)} />}

      {rows.length === 0 ? (
        <div className="card empty">
          {showArchived ? (
            <><h2>No archived clients</h2><p>When you archive a finished client, they move here.</p></>
          ) : (
            <>
              <h2>No clients yet</h2>
              <p style={{ maxWidth: 440, margin: "0 auto 18px" }}>Add a client, tick what they still owe you for their site, and send them one link. You&apos;ll see each item get stamped as it comes in.</p>
              <div className="row" style={{ justifyContent: "center" }}>
                <Link className="btn" href="/clients/new">Add your first client</Link>
                <Link className="btn secondary" href="/clients/import">Import a spreadsheet</Link>
              </div>
            </>
          )}
        </div>
      ) : (
        <div className="tablecard">
          <table>
            <thead>
              <tr>
                <th>Client</th>
                <th>Items in</th>
                <th className="num hide-sm">Received</th>
                <th className="num">Missing</th>
                <th className="hide-sm">Needed by</th>
                <th className="hide-sm">Last received</th>
                <th className="hide-sm">Last reminder</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ c, received, missing, active, status, lastIn, lastReminder }) => (
                <tr key={c.id} className={status === "overdue" ? "is-overdue" : undefined}>
                  <td>
                    <Link className="cname" href={`/clients/${c.id}`}>{c.lastName}, {c.firstName}</Link>
                    {c.project && <div className="cproject">{c.project}</div>}
                  </td>
                  <td>
                    <div className="meter" aria-label={`${received} of ${active} in`}>
                      <div className="meter-bar"><i style={{ width: `${active ? (received / active) * 100 : 0}%` }} /></div>
                      <small>{received}/{active}</small>
                    </div>
                  </td>
                  <td className="num hide-sm" data-testid="received">{received}</td>
                  <td className="num" data-testid="missing">{missing}</td>
                  <td className="hide-sm">
                    {c.dueDate ? (
                      <span className={missing > 0 && daysUntil(c.dueDate) < 0 ? "late" : undefined} title={missing > 0 ? dueText(daysUntil(c.dueDate)) : undefined}>{formatDue(c.dueDate)}</span>
                    ) : "—"}
                  </td>
                  <td className="hide-sm">{fmtDate(lastIn)}</td>
                  <td className="hide-sm">{fmtDate(lastReminder)}</td>
                  <td><span className={`pill ${status}`}>{STATUS_LABEL[status]}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {rows.length > 0 && (
        <p className="legend">
          Overdue means something is still missing {OVERDUE_AFTER_DAYS} or more days after the link went out. Overdue clients come first, then the soonest content dates.
        </p>
      )}
    </>
  );
}
