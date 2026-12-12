import Link from "next/link";
import { AuthForm } from "@/app/components/AuthForm";
import { loginAction } from "@/app/actions/auth";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ reset?: string }> }) {
  const { reset } = await searchParams;
  return (
    <>
      <h1>Welcome back</h1>
      {reset && <div className="notice">Password changed. Log in with your new password.</div>}
      <AuthForm
        action={loginAction}
        submit="Log in"
        fields={[
          { name: "email", label: "Email", type: "email", autoComplete: "email" },
          { name: "password", label: "Password", type: "password", autoComplete: "current-password" },
        ]}
      />
      <p className="muted" style={{ marginTop: 14 }}>
        <Link href="/forgot-password">Forgot your password?</Link>
      </p>
      <p className="muted">New to Still Need? <Link href="/signup">Start a free trial</Link></p>
    </>
  );
}
