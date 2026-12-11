-- CreateEnum
CREATE TYPE "ActivityKind" AS ENUM ('CLIENT_UPLOAD', 'CLIENT_DOES_NOT_HAVE', 'FILE_VIEWED', 'FILES_DOWNLOADED', 'FILE_DELETED', 'FILES_EXPIRED', 'LINK_CREATED', 'LINK_REVOKED', 'LINK_EMAILED', 'REMINDER_SENT', 'CLIENT_ARCHIVED', 'CLIENT_UNARCHIVED', 'LOGIN', 'LOGIN_FAILED', 'PASSWORD_CHANGED', 'TWO_STEP_ON', 'TWO_STEP_OFF', 'EMAIL_CHANGED');

-- AlterTable
ALTER TABLE "Client" ADD COLUMN     "filesPurgedAt" TIMESTAMP(3),
ADD COLUMN     "lastNotifiedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "Preparer" ADD COLUMN     "emailVerifiedAt" TIMESTAMP(3),
ADD COLUMN     "notifyUploads" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "retentionMonths" INTEGER,
ADD COLUMN     "totpEnabledAt" TIMESTAMP(3),
ADD COLUMN     "totpSecretEnc" TEXT;

-- CreateTable
CREATE TABLE "BackupCode" (
    "id" TEXT NOT NULL,
    "preparerId" TEXT NOT NULL,
    "codeHash" TEXT NOT NULL,
    "usedAt" TIMESTAMP(3),

    CONSTRAINT "BackupCode_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LoginChallenge" (
    "id" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "preparerId" TEXT NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "expiresAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LoginChallenge_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EmailVerification" (
    "id" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "preparerId" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "usedAt" TIMESTAMP(3),

    CONSTRAINT "EmailVerification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ActivityEvent" (
    "id" TEXT NOT NULL,
    "preparerId" TEXT NOT NULL,
    "clientId" TEXT,
    "kind" "ActivityKind" NOT NULL,
    "actor" TEXT NOT NULL,
    "detail" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ActivityEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "BackupCode_preparerId_idx" ON "BackupCode"("preparerId");

-- CreateIndex
CREATE UNIQUE INDEX "LoginChallenge_tokenHash_key" ON "LoginChallenge"("tokenHash");

-- CreateIndex
CREATE UNIQUE INDEX "EmailVerification_tokenHash_key" ON "EmailVerification"("tokenHash");

-- CreateIndex
CREATE INDEX "ActivityEvent_preparerId_createdAt_idx" ON "ActivityEvent"("preparerId", "createdAt");

-- CreateIndex
CREATE INDEX "ActivityEvent_clientId_createdAt_idx" ON "ActivityEvent"("clientId", "createdAt");

-- AddForeignKey
ALTER TABLE "BackupCode" ADD CONSTRAINT "BackupCode_preparerId_fkey" FOREIGN KEY ("preparerId") REFERENCES "Preparer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LoginChallenge" ADD CONSTRAINT "LoginChallenge_preparerId_fkey" FOREIGN KEY ("preparerId") REFERENCES "Preparer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmailVerification" ADD CONSTRAINT "EmailVerification_preparerId_fkey" FOREIGN KEY ("preparerId") REFERENCES "Preparer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ActivityEvent" ADD CONSTRAINT "ActivityEvent_preparerId_fkey" FOREIGN KEY ("preparerId") REFERENCES "Preparer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ActivityEvent" ADD CONSTRAINT "ActivityEvent_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Accounts that existed before email verification count as verified.
UPDATE "Preparer" SET "emailVerifiedAt" = "createdAt" WHERE "emailVerifiedAt" IS NULL;
