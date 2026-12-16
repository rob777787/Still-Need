import Link from "next/link";
import { requirePreparer } from "@/lib/auth";
import { db } from "@/lib/db";
import { defaultTaxYear, nextDeadline, OVERDUE_AFTER_DAYS } from "@/lib/checklist";
import { clientStatus, itemState, STATUS_LABEL, type ClientStatus } from "@/lib/status";
import { fmtDate } from "@/lib/format";
import { unsentClients } from "@/lib/bulk";
import { SendAllLinks, Rollover } from "./BulkTools";

export const dynamic = "force-dynamic";
export const metadata = { title: "Clients" };

const ORDER: Record<ClientStatus, number> = { overdue: 0, waiting: 1, not_sent: 2, complete: 3 };
const plural = (n: number, one: string, many = one + "s") => `${n} ${n === 1 ? one : many}`;

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ year?: string; archived?: string }> }) {
  const p = await requirePreparer();
  const sp = await searchParams;
  const showArchived = sp.archived === "1";
  const yearParam = Number(sp.year);
  const year = Number.isInteger(yearParam) && yearParam > 1999 && yearParam < 2101 ? yearParam : defaultTaxYear();

  const years = await db.client.findMany({ where: { preparerId: p.id }, distinct: ["taxYear"], select: { taxYear: true } });
  const yearOptions = Array.from(new Set([defaultTaxYear(), year, ...years.map((y) => y.taxYear)])).sort((a, b) => b - a);

  const clients = await db.client.findMany({
    where: { preparerId: p.id, taxYear: year, archivedAt: showArchived ? { not: null } : null },
    include: {
      items: { select: { override: true, _count: { select: { files: true } } } },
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
      return { c, received, missing, active, status, lastUpload: c.files[0]?.createdAt, lastReminder: c.reminders[0]?.sentAt };
    })
    .sort((a, b) => ORDER[a.status] - ORDER[b.status] || a.c.lastName.localeCompare(b.c.lastName));

  const docsOut = rows.reduce((n, r) => n + r.missing, 0);
  const owing = rows.filter((r) => r.missing > 0).length;
  const overdue = rows.filter((r) => r.status === "overdue").length;
  const notSent = rows.filter((r) => r.status === "not_sent").length;
  const done = rows.filter((r) => r.status === "complete").length;
  const deadline = nextDeadline();
  const unsent = showArchived ? [] : await unsentClients(p.id, year);
  const thisYear = defaultTaxYear();
  const firstName = p.name.split(/[\s,]/)[0];

  let summary: React.ReactNode;
  if (showArchived) summary = <>Archived clients stay here, and their files stay downloadable.</>;
  else if (rows.length === 0) summary = <>Add your first client and send them a link. It takes about two minutes.</>;
  else if (docsOut === 0) summary = <>Every client is complete. Nothing left to chase for {year}.</>;
  else
    summary = (
      <>
        You&apos;re waiting on <b>{plural(docsOut, "document")}</b> from <b>{plural(owing, "client")}</b>.
        {overdue > 0 && <> <b>{overdue}</b> {overdue === 1 ? "is" : "are"} overdue.</>}
        {notSent > 0 && <> {plural(notSent, "client")} still {notSent === 1 ? "needs" : "need"} a link.</>}
        {done > 0 && <> {done} {done === 1 ? "is" : "are"} complete.</>}
      </>
    );

  return (
    <>
      <div className="dash-head">
        <div>
          <h1>{showArchived ? `Archived, ${year}` : rows.length === 0 ? `Welcome, ${firstName}` : `Clients, ${year}`}</h1>
          <p className="dash-sum">{summary}</p>
        </div>
        {!showArchived && (
          <div className="countdown" title="Days left to the next filing deadline">
            <b>{deadline.days}</b>
            <span>{deadline.days === 1 ? "day" : "days"} until {deadline.label}</span>
          </div>
        )}
      </div>

      {!p.totpEnabledAt && (
        <div className="notice" style={{ background: "var(--amber-bg)", color: "#6f4300", borderColor: "var(--amber)" }}>
          <b>Turn on two-step login.</b> The FTC Safeguards Rule requires it for anyone who can see client tax information.{" "}
          <Link href="/settings#two-step" style={{ color: "inherit", fontWeight: 700 }}>Turn it on in Settings</Link>
        </div>
      )}

      <form className="dash-tools" method="get">
        <select name="year" defaultValue={year} aria-label="Tax year">
          {yearOptions.map((y) => <option key={y} value={y}>Tax year {y}</option>)}
        </select>
        {showArchived && <input type="hidden" name="archived" value="1" />}
        <button className="btn secondary small">Show</button>
        <span className="grow" />
        <Link className="btn ghost small" href={showArchived ? `/dashboard?year=${year}` : `/dashboard?year=${year}&archived=1`}>
          {showArchived ? "Back to active clients" : "Archived clients"}
        </Link>
        {!showArchived && <Link className="btn secondary" href="/clients/import">Import</Link>}
        {!showArchived && <Link className="btn" href="/clients/new">Add client</Link>}
      </form>

      {!showArchived && <SendAllLinks taxYear={year} count={unsent.length} names={unsent.slice(0, 3).map((c) => `${c.firstName} ${c.lastName}`)} />}
      {!showArchived && year < thisYear && rows.length > 0 && <Rollover from={year} to={thisYear} count={rows.length} />}

      {rows.length === 0 ? (
        <div className="card empty">
          {showArchived ? (
            <><h2>No archived clients for {year}</h2><p>When you archive a finished client, they move here.</p></>
          ) : (
            <>
              <h2>No clients for {year} yet</h2>
              <p style={{ maxWidth: 440, margin: "0 auto 18px" }}>Add a client, tick the documents they still owe you, and send them one link. You&apos;ll see each document get stamped as it comes in.</p>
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
                <th>Documents in</th>
                <th className="num hide-sm">Received</th>
                <th className="num">Missing</th>
                <th className="hide-sm">Last upload</th>
                <th className="hide-sm">Last reminder</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ c, received, missing, active, status, lastUpload, lastReminder }) => (
                <tr key={c.id} className={status === "overdue" ? "is-overdue" : undefined}>
                  <td><Link className="cname" href={`/clients/${c.id}`}>{c.lastName}, {c.firstName}</Link></td>
                  <td>
                    <div className="meter" aria-label={`${received} of ${active} in`}>
                      <div className="meter-bar"><i style={{ width: `${active ? (received / active) * 100 : 0}%` }} /></div>
                      <small>{received}/{active}</small>
                    </div>
                  </td>
                  <td className="num hide-sm" data-testid="received">{received}</td>
                  <td className="num" data-testid="missing">{missing}</td>
                  <td className="hide-sm">{fmtDate(lastUpload)}</td>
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
          Overdue means documents are still missing {OVERDUE_AFTER_DAYS} or more days after the link went out. Clients who owe you the most come first.
        </p>
      )}
    </>
  );
}
