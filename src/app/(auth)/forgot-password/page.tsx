import Link from "next/link";
import { AuthForm } from "@/app/components/AuthForm";
import { forgotAction } from "@/app/actions/auth";

export default function ForgotPage() {
  return (
    <>
      <h1>Reset your password</h1>
      <p className="muted">We&apos;ll email you a link to set a new one.</p>
      <AuthForm action={forgotAction} submit="Email me a reset link" fields={[{ name: "email", label: "Email", type: "email", autoComplete: "email" }]} />
      <p className="muted" style={{ marginTop: 14 }}><Link href="/login">Back to log in</Link></p>
    </>
  );
}
