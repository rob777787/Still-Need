import Link from "next/link";
import { AuthForm } from "@/app/components/AuthForm";
import { signupAction } from "@/app/actions/auth";

export default function SignupPage() {
  return (
    <>
      <h1>Start your free trial</h1>
      <AuthForm
        action={signupAction}
        submit="Sign up"
        fields={[
          { name: "name", label: "Your name or practice name", type: "text", autoComplete: "organization", hint: "Clients see this on their upload page." },
          { name: "email", label: "Email", type: "email", autoComplete: "email" },
          { name: "password", label: "Password", type: "password", autoComplete: "new-password", hint: "At least 10 characters." },
        ]}
      />
      <p className="muted" style={{ marginTop: 14, fontSize: ".88rem" }}>
        By signing up you agree to the <Link href="/terms">Terms</Link> and <Link href="/privacy">Privacy</Link> policy. Your 14-day trial needs no card.
      </p>
      <p className="muted">Already have an account? <Link href="/login">Log in</Link></p>
    </>
  );
}
