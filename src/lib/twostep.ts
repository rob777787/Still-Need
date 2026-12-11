import { db } from "./db";
import { randomInt } from "node:crypto";
import { decrypt, encrypt, sha256 } from "./crypto";
import { verifyTotp } from "./totp";

/** Check a two-step code: an authenticator code, or an unused backup code (used up on success). */
export async function checkSecondFactor(preparerId: string, raw: string): Promise<false | "totp" | "backup"> {
  const p = await db.preparer.findUnique({ where: { id: preparerId } });
  if (!p?.totpSecretEnc || !p.totpEnabledAt) return false;
  const code = raw.trim();
  if (verifyTotp(decrypt(p.totpSecretEnc), code)) return "totp";
  const norm = code.toLowerCase().replace(/[^a-z0-9]/g, "");
  if (norm.length !== 10) return false;
  const used = await db.backupCode.updateMany({ where: { preparerId, codeHash: sha256(norm), usedAt: null }, data: { usedAt: new Date() } });
  return used.count === 1 ? "backup" : false;
}

export function encryptSecret(secret: string) {
  return encrypt(secret);
}

/** Ten one-time backup codes, shown once. Only their hashes are kept. */
export async function newBackupCodes(preparerId: string): Promise<string[]> {
  const abc = "abcdefghjkmnpqrstuvwxyz23456789";
  const codes = Array.from({ length: 10 }, () => Array.from({ length: 10 }, () => abc[randomInt(abc.length)]).join(""));
  await db.$transaction([
    db.backupCode.deleteMany({ where: { preparerId } }),
    db.backupCode.createMany({ data: codes.map((c) => ({ preparerId, codeHash: sha256(c) })) }),
  ]);
  return codes.map((c) => `${c.slice(0, 5)}-${c.slice(5)}`);
}
