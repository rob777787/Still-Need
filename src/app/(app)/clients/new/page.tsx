import Link from "next/link";
import { requirePreparer } from "@/lib/auth";
import { DEFAULT_ITEMS, STARTER_ITEMS } from "@/lib/checklist";
import { NewClientForm } from "./NewClientForm";

export default async function NewClientPage() {
  await requirePreparer();
  return (
    <div style={{ maxWidth: 720 }}>
      <div className="spread" style={{ marginBottom: 14 }}>
        <h1 style={{ margin: 0 }}>Add a client</h1>
        <Link className="btn secondary small" href="/clients/import">Import many from a spreadsheet</Link>
      </div>
      <NewClientForm checklist={DEFAULT_ITEMS} starter={STARTER_ITEMS} />
    </div>
  );
}
