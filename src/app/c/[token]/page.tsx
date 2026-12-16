import type { Metadata } from "next";
import { db } from "@/lib/db";
import { projectName, resolveToken } from "@/lib/links";
import { hintFor } from "@/lib/checklist";
import { MAX_UPLOAD_MB } from "@/lib/filetype";
import { ClientChecklist, type CItem } from "./ClientChecklist";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "What we need from you", robots: { index: false, follow: false } };

export default async function ClientUploadPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const link = await resolveToken(token);
  if (!link) {
    // Deliberately says nothing about who, what, or why.
    return (
      <div className="cbody">
        <div className="cpage">
          <div className="dead">This link is no longer valid.</div>
        </div>
      </div>
    );
  }
  const c = link.client;
  const items = await db.item.findMany({
    where: { clientId: c.id, OR: [{ override: null }, { override: "IN_PERSON" }] }, // not-needed items are hidden
    orderBy: { position: "asc" },
    include: { files: { orderBy: { createdAt: "asc" }, select: { id: true, originalName: true, createdAt: true } } },
  });
  const initial: CItem[] = items.map((i) => ({
    id: i.id,
    label: i.label,
    kind: i.kind,
    hint: hintFor(i.label) ?? null,
    answer: i.answer,
    inPerson: i.override === "IN_PERSON",
    dontHave: !!i.clientDoesNotHave,
    files: i.files.map((f) => ({ id: f.id, name: f.originalName })),
    receivedAt: (i.files.at(-1)?.createdAt ?? i.answeredAt)?.toISOString() ?? null,
  }));
  return (
    <div className="cbody">
      <div className="cpage">
        <header className="letterhead">
          <div className="letterhead-from">A request from</div>
          <div className="letterhead-name">{c.preparer.name}</div>
        </header>
        <h1>Hi {c.firstName}</h1>
        <p className="from">
          To build <b>{projectName(c)}</b>, <b>{c.preparer.name}</b> needs the things below from you. Upload files, or type your answers right here. No account or app needed, and you can come back to this page any time.
        </p>
        <ClientChecklist token={token} initial={initial} preparerName={c.preparer.name} />
        <div className="cfoot">
          <svg width="16" height="18" viewBox="0 0 16 18" aria-hidden><rect x="1.5" y="7.5" width="13" height="9" rx="1.5" fill="none" stroke="currentColor" strokeWidth="1.6" /><path d="M4.5 7.5V5a3.5 3.5 0 0 1 7 0v2.5" fill="none" stroke="currentColor" strokeWidth="1.6" /></svg>
          <span>This page is private to you, so please don&apos;t forward the link. What you send goes straight to {c.preparer.name} and is stored privately. Files can be up to {MAX_UPLOAD_MB} MB each. Please don&apos;t type passwords here.</span>
        </div>
      </div>
    </div>
  );
}
