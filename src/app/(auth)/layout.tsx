import Link from "next/link";
import { redirect } from "next/navigation";
import { currentPreparer } from "@/lib/auth";

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  if (await currentPreparer()) redirect("/dashboard");
  return (
    <div className="narrow">
      <p><Link href="/" className="brand">Still <span>Need</span></Link></p>
      <div className="card">{children}</div>
    </div>
  );
}
