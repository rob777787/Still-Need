import { requirePreparer } from "@/lib/auth";
import { DEFAULT_CHECKLIST, defaultTaxYear } from "@/lib/checklist";
import { NewClientForm } from "./NewClientForm";

export default async function NewClientPage() {
  await requirePreparer();
  return (
    <div style={{ maxWidth: 680 }}>
      <h1>Add a client</h1>
      <NewClientForm checklist={DEFAULT_CHECKLIST} taxYear={defaultTaxYear()} />
    </div>
  );
}
