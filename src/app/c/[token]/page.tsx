import type { Metadata } from "next";
import { db } from "@/lib/db";
import { resolveToken } from "@/lib/links";
import { ClientChecklist, type CItem } from "./ClientChecklist";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Your documents", robots: { index: false, follow: false } };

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
    inPerson: i.override === "IN_PERSON",
    dontHave: !!i.clientDoesNotHave,
    files: i.files.map((f) => ({ id: f.id, name: f.originalName })),
    receivedAt: i.files.at(-1)?.createdAt.toISOString() ?? null,
  }));
  return (
    <div className="cbody">
      <div className="cpage">
        <header className="letterhead">
          <div className="letterhead-from">Document request from</div>
          <div className="letterhead-name">{c.preparer.name}</div>
        </header>
        <h1>Hi {c.firstName}</h1>
        <p className="from">
          To finish your <b>{c.taxYear}</b> taxes, <b>{c.preparer.name}</b> still needs the documents below. Take a photo of each one, or upload a file. No account or app needed.
        </p>
        <ClientChecklist token={token} initial={initial} preparerName={c.preparer.name} />
        <div className="cfoot">
          <svg width="16" height="18" viewBox="0 0 16 18" aria-hidden><rect x="1.5" y="7.5" width="13" height="9" rx="1.5" fill="none" stroke="currentColor" strokeWidth="1.6" /><path d="M4.5 7.5V5a3.5 3.5 0 0 1 7 0v2.5" fill="none" stroke="currentColor" strokeWidth="1.6" /></svg>
          <span>This page is private to you, so please don&apos;t forward the link. Your files go straight to {c.preparer.name} and are stored privately. Photos and PDFs up to 15 MB each.</span>
        </div>
      </div>
    </div>
  );
}
