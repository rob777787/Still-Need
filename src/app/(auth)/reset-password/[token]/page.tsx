import { AuthForm } from "@/app/components/AuthForm";
import { resetAction } from "@/app/actions/auth";

export default async function ResetPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return (
    <>
      <h1>Choose a new password</h1>
      <AuthForm
        action={resetAction}
        submit="Save password"
        hidden={{ token }}
        fields={[{ name: "password", label: "New password", type: "password", autoComplete: "new-password", hint: "At least 10 characters." }]}
      />
    </>
  );
}
