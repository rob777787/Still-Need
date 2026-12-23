import Link from "next/link";
import { requirePreparer } from "@/lib/auth";
import { NewJobForm } from "./NewJobForm";

export const metadata = { title: "Send a job" };

export default async function NewJob() {
  const p = await requirePreparer();
  return (
    <div className="col">
      <h1>Send a job</h1>
      <p className="muted">Write it the way you&apos;d text it. We use your prices and never make one up.</p>
      {!p.license && <p>Your CSLB license number goes on the proposal. <Link href="/settings">Add it in Settings</Link>.</p>}
      <NewJobForm />
    </div>
  );
}
