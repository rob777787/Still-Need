import Link from "next/link";
import { requirePreparer } from "@/lib/auth";
import { DEFAULT_CHECKLIST, defaultTaxYear } from "@/lib/checklist";
import { NewClientForm } from "./NewClientForm";

export default async function NewClientPage() {
  await requirePreparer();
  return (
    <div style={{ maxWidth: 680 }}>
      <div className="spread" style={{ marginBottom: 14 }}>
        <h1 style={{ margin: 0 }}>Add a client</h1>
        <Link className="btn secondary small" href="/clients/import">Import many from a spreadsheet</Link>
      </div>
      <NewClientForm checklist={DEFAULT_CHECKLIST} taxYear={defaultTaxYear()} />
    </div>
  );
}
