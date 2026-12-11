import { redirect } from "next/navigation";
import { AuthForm } from "@/app/components/AuthForm";
import { twoStepAction } from "@/app/actions/auth";
import { currentChallenge } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function TwoStepPage() {
  if (!(await currentChallenge())) redirect("/login");
  return (
    <>
      <h1>Enter your code</h1>
      <p className="muted">Open your authenticator app and enter the 6-digit code for Still Need. Lost your phone? Enter one of your backup codes.</p>
      <AuthForm
        action={twoStepAction}
        submit="Log in"
        fields={[{ name: "code", label: "Code", type: "text", autoComplete: "one-time-code" }]}
      />
    </>
  );
}
