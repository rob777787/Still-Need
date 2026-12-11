import Link from "next/link";
import { AuthForm } from "@/app/components/AuthForm";
import { signupAction } from "@/app/actions/auth";

export default function SignupPage() {
  return (
    <>
      <h1>Create your account</h1>
      <AuthForm
        action={signupAction}
        submit="Sign up"
        fields={[
          { name: "name", label: "Your name or practice name", type: "text", autoComplete: "organization", hint: "Clients see this on their upload page." },
          { name: "email", label: "Email", type: "email", autoComplete: "email" },
          { name: "password", label: "Password", type: "password", autoComplete: "new-password", hint: "At least 10 characters." },
        ]}
      />
      <p className="muted" style={{ marginTop: 14 }}>Already have an account? <Link href="/login">Log in</Link></p>
    </>
  );
}
