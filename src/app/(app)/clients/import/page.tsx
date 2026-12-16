import Link from "next/link";
import { requirePreparer } from "@/lib/auth";
import { DEFAULT_ITEMS, STARTER_ITEMS } from "@/lib/checklist";
import { ImportForm } from "./ImportForm";

export const metadata = { title: "Import clients" };

export default async function ImportPage() {
  await requirePreparer();
  return (
    <div style={{ maxWidth: 760 }}>
      <Link className="back" href="/dashboard">← All clients</Link>
      <h1>Import your clients</h1>
      <p className="muted" style={{ fontSize: "1.05rem", maxWidth: "38em" }}>
        Bring in your whole client list at once from a spreadsheet. Excel, Google Sheets, your CRM or your invoicing tool can all save a client list as a CSV file.
        Everyone starts with the same list of things to send, and you can adjust each client afterward.
      </p>
      <ImportForm checklist={DEFAULT_ITEMS} starter={STARTER_ITEMS} />
    </div>
  );
}
