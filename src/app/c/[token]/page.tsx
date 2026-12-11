import type { Metadata } from "next";
import { db } from "@/lib/db";
import { resolveToken } from "@/lib/links";
import { ClientChecklist, type CItem } from "./ClientChecklist";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Your documents · Still Need", robots: { index: false, follow: false } };

export default async function ClientUploadPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const link = await resolveToken(token);
  if (!link) {
    // Deliberately says nothing about who, what, or why.
    return <div className="cpage"><div className="dead">This link is no longer valid.</div></div>;
  }
  const c = link.client;
  const items = await db.item.findMany({
    where: { clientId: c.id, OR: [{ override: null }, { override: "IN_PERSON" }] }, // not-needed items are hidden
    orderBy: { position: "asc" },
    include: { files: { orderBy: { createdAt: "asc" }, select: { id: true, originalName: true } } },
  });
  const initial: CItem[] = items.map((i) => ({
    id: i.id,
    label: i.label,
    inPerson: i.override === "IN_PERSON",
    dontHave: !!i.clientDoesNotHave,
    files: i.files.map((f) => ({ id: f.id, name: f.originalName })),
  }));
  return (
    <div className="cpage">
      <h1>Hi {c.firstName}</h1>
      <p className="from">
        <b>{c.preparer.name}</b> needs these documents for your <b>{c.taxYear}</b> taxes. Take a photo or upload a file for each one.
      </p>
      <ClientChecklist token={token} initial={initial} preparerName={c.preparer.name} />
      <p className="muted" style={{ fontSize: ".9rem", marginTop: 28 }}>
        This page is private to you. Please don&apos;t share the link. Photos and PDFs up to 15 MB.
      </p>
    </div>
  );
}
