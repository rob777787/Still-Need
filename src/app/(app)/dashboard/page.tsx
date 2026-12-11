import Link from "next/link";
import { requirePreparer } from "@/lib/auth";
import { db } from "@/lib/db";
import { defaultTaxYear, OVERDUE_AFTER_DAYS } from "@/lib/checklist";
import { clientStatus, itemState, STATUS_LABEL, type ClientStatus } from "@/lib/status";
import { fmtDate } from "@/lib/format";

export const dynamic = "force-dynamic";

const ORDER: Record<ClientStatus, number> = { overdue: 0, waiting: 1, not_sent: 2, complete: 3 };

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
      return { c, received, missing, status, lastUpload: c.files[0]?.createdAt, lastReminder: c.reminders[0]?.sentAt };
    })
    .sort((a, b) => ORDER[a.status] - ORDER[b.status] || a.c.lastName.localeCompare(b.c.lastName));

  return (
    <>
      <div className="spread" style={{ marginBottom: 16 }}>
        <h1 style={{ margin: 0 }}>{showArchived ? "Archived clients" : "Clients"} · {year}</h1>
        <form className="row" method="get">
          <select name="year" defaultValue={year} aria-label="Tax year" style={{ width: "auto" }}>
            {yearOptions.map((y) => <option key={y} value={y}>Tax year {y}</option>)}
          </select>
          {showArchived && <input type="hidden" name="archived" value="1" />}
          <button className="btn secondary small">Show</button>
          <Link className="btn ghost small" href={showArchived ? `/dashboard?year=${year}` : `/dashboard?year=${year}&archived=1`}>
            {showArchived ? "Back to active" : "Archived"}
          </Link>
          {!showArchived && <Link className="btn" href="/clients/new">Add client</Link>}
        </form>
      </div>

      {rows.length === 0 ? (
        <div className="card empty">
          {showArchived ? (
            <><h2>No archived clients for {year}</h2><p>Archived clients show up here and stay downloadable.</p></>
          ) : (
            <>
              <h2>No clients for {year} yet</h2>
              <p>Add a client, pick the documents they still owe you, and send them one link.</p>
              <Link className="btn" href="/clients/new">Add your first client</Link>
            </>
          )}
        </div>
      ) : (
        <div className="tablecard">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th className="num">Received</th>
                <th className="num">Missing</th>
                <th className="hide-sm">Last upload</th>
                <th className="hide-sm">Last reminder</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ c, received, missing, status, lastUpload, lastReminder }) => (
                <tr key={c.id}>
                  <td><Link href={`/clients/${c.id}`}><b>{c.lastName}, {c.firstName}</b></Link></td>
                  <td className="num" data-testid="received">{received}</td>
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
      <p className="muted" style={{ marginTop: 12, fontSize: ".85rem" }}>
        Not sent: no link sent yet. Waiting: link sent, documents still missing. Overdue: still missing {OVERDUE_AFTER_DAYS}+ days after the link went out. Complete: nothing missing.
      </p>
    </>
  );
}
