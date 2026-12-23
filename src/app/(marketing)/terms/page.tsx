import Link from "next/link";
import { LEGAL } from "../legal";

export const metadata = { title: "Terms" };

export default function Terms() {
  return (
    <article className="mk-doc">
      <h1>Terms</h1>
      <p className="muted">Last updated {LEGAL.updated}</p>
      <p>These terms are between you and {LEGAL.name}. By making an account you agree to them.</p>
      <h2>What we do</h2>
      <p>You send us a job and your prices. We write a one-page proposal from them. We don&apos;t set prices, measure jobs, or give legal, tax or construction advice.</p>
      <h2>Your part</h2>
      <p>The proposal goes out under your name. Read every price, date and name before you send it. You&apos;re responsible for the prices you give us, for the work, and for having the license, permits and insurance the job needs.</p>
      <h2>A proposal is not a contract</h2>
      <p>California requires a written contract for most home improvement work, with wording our proposal doesn&apos;t have. You need to give your customer that contract before you take a deposit or start work.</p>
      <h2>If we get something wrong</h2>
      <p>If the proposal doesn&apos;t match what you sent us, tell us and we&apos;ll fix it at no charge.</p>
      <h2>Paying</h2>
      <p>One proposal is $50, paid when it&apos;s ready. The monthly plan is $200 for up to ten proposals. It renews each month until you cancel, and unused proposals don&apos;t carry over. You can cancel in Settings.</p>
      <h2>What not to send</h2>
      <p>Don&apos;t send Social Security numbers, tax forms, medical papers, or anything else that isn&apos;t about the job. We delete them if we see them. Only send photos and customer details you&apos;re allowed to share.</p>
      <h2>Limits</h2>
      <p>The service comes as it is, without warranties. As far as the law allows, we aren&apos;t liable for lost profits or indirect losses, and our total liability is limited to what you paid us in the twelve months before the claim.</p>
      <h2>Ending it</h2>
      <p>You can delete your account in Settings at any time. We can close an account that breaks these terms. California law applies.</p>
      <p>See also our <Link href="/privacy">privacy policy</Link>.{LEGAL.email && <> Questions go to <a href={`mailto:${LEGAL.email}`}>{LEGAL.email}</a>.</>}</p>
    </article>
  );
}
