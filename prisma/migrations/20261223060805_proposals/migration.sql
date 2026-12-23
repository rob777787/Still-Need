-- CreateEnum
CREATE TYPE "JobStatus" AS ENUM ('NEW', 'CHANGES', 'READY');

-- CreateEnum
CREATE TYPE "PaidVia" AS ENUM ('CARD', 'PLAN', 'DESK');

-- AlterTable
ALTER TABLE "Preparer" ADD COLUMN     "city" TEXT,
ADD COLUMN     "company" TEXT,
ADD COLUMN     "license" TEXT,
ADD COLUMN     "logoKey" TEXT,
ADD COLUMN     "phone" TEXT,
ADD COLUMN     "planPeriodStart" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "Job" (
    "id" TEXT NOT NULL,
    "preparerId" TEXT NOT NULL,
    "status" "JobStatus" NOT NULL DEFAULT 'NEW',
    "customerName" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "notes" TEXT NOT NULL,
    "changeNote" TEXT,
    "draft" JSONB,
    "sent" JSONB,
    "sentAt" TIMESTAMP(3),
    "paidAt" TIMESTAMP(3),
    "paidVia" "PaidVia",
    "shareHash" TEXT,
    "shareEnc" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Job_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "JobPhoto" (
    "id" TEXT NOT NULL,
    "jobId" TEXT NOT NULL,
    "preparerId" TEXT NOT NULL,
    "storageKey" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "JobPhoto_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Job_shareHash_key" ON "Job"("shareHash");

-- CreateIndex
CREATE INDEX "Job_preparerId_createdAt_idx" ON "Job"("preparerId", "createdAt");

-- CreateIndex
CREATE INDEX "Job_status_createdAt_idx" ON "Job"("status", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "JobPhoto_storageKey_key" ON "JobPhoto"("storageKey");

-- CreateIndex
CREATE INDEX "JobPhoto_jobId_idx" ON "JobPhoto"("jobId");

-- AddForeignKey
ALTER TABLE "Job" ADD CONSTRAINT "Job_preparerId_fkey" FOREIGN KEY ("preparerId") REFERENCES "Preparer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JobPhoto" ADD CONSTRAINT "JobPhoto_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "Job"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JobPhoto" ADD CONSTRAINT "JobPhoto_preparerId_fkey" FOREIGN KEY ("preparerId") REFERENCES "Preparer"("id") ON DELETE CASCADE ON UPDATE CASCADE;
