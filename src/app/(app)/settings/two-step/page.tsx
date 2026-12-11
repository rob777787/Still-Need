import Link from "next/link";
import { redirect } from "next/navigation";
import QRCode from "qrcode";
import { requirePreparer } from "@/lib/auth";
import { db } from "@/lib/db";
import { decrypt } from "@/lib/crypto";
import { otpauthUri } from "@/lib/totp";
import { EnableTwoStepForm } from "../SettingsForms";

export const dynamic = "force-dynamic";
export const metadata = { title: "Two-step login" };

export default async function TwoStepSetup() {
  const p = await requirePreparer();
  const row = await db.preparer.findUniqueOrThrow({ where: { id: p.id } });
  if (!row.totpSecretEnc || row.totpEnabledAt) redirect("/settings");
  const secret = decrypt(row.totpSecretEnc);
  const qr = await QRCode.toDataURL(otpauthUri(secret, p.email), { margin: 1, width: 220 });
  return (
    <div style={{ maxWidth: 560 }}>
      <p><Link href="/settings">← Settings</Link></p>
      <h1>Turn on two-step login</h1>
      <div className="card">
        <p>1. Open an authenticator app on your phone (Google Authenticator, Microsoft Authenticator, 1Password, Authy) and scan this code.</p>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={qr} alt="QR code for your authenticator app" width={220} height={220} style={{ display: "block", margin: "8px 0 12px" }} />
        <p className="muted" style={{ fontSize: ".9rem" }}>Can&apos;t scan? Enter this key instead: <code style={{ wordBreak: "break-all" }}>{secret.match(/.{1,4}/g)!.join(" ")}</code></p>
        <p>2. Enter the 6-digit code the app shows.</p>
        <EnableTwoStepForm />
      </div>
    </div>
  );
}
