import Link from "next/link";
import { AuthForm } from "@/app/components/AuthForm";
import { signupAction } from "@/app/actions/auth";

export default function SignupPage() {
  return (
    <>
      <h1>Make an account</h1>
      <AuthForm
        action={signupAction}
        submit="Sign up"
        fields={[
          { name: "company", label: "Company name", type: "text", autoComplete: "organization", hint: "Printed at the top of your proposals." },
          { name: "name", label: "Your name", type: "text", autoComplete: "name" },
          { name: "email", label: "Email", type: "email", autoComplete: "email" },
          { name: "password", label: "Password", type: "password", autoComplete: "new-password", hint: "At least 10 characters." },
        ]}
      />
      <p className="muted" style={{ marginTop: 14, fontSize: ".88rem" }}>
        By signing up you agree to the <Link href="/terms">Terms</Link> and <Link href="/privacy">Privacy</Link> policy.
      </p>
      <p className="muted">Already have an account? <Link href="/login">Log in</Link></p>
    </>
  );
}
