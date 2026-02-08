-- CreateEnum
CREATE TYPE "RescheduleProposedBy" AS ENUM ('PROVIDER_WEB', 'PROVIDER_BOT');

-- CreateEnum
CREATE TYPE "RescheduleStatus" AS ENUM ('PENDING', 'ACCEPTED', 'DECLINED', 'EXPIRED');

-- CreateTable
CREATE TABLE "RescheduleProposal" (
    "id" TEXT NOT NULL,
    "appointmentId" TEXT NOT NULL,
    "oldDate" TIMESTAMP(3) NOT NULL,
    "oldTime" TEXT NOT NULL,
    "proposedDate" TIMESTAMP(3) NOT NULL,
    "proposedTime" TEXT NOT NULL,
    "proposedBy" "RescheduleProposedBy" NOT NULL,
    "status" "RescheduleStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RescheduleProposal_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "RescheduleProposal_appointmentId_idx" ON "RescheduleProposal"("appointmentId");

-- CreateIndex
CREATE INDEX "RescheduleProposal_status_idx" ON "RescheduleProposal"("status");

-- Partial unique index: only ONE pending proposal per booking
CREATE UNIQUE INDEX "one_pending_proposal_per_booking"
ON "RescheduleProposal" ("appointmentId")
WHERE "status" = 'PENDING';

-- AddForeignKey
ALTER TABLE "RescheduleProposal" ADD CONSTRAINT "RescheduleProposal_appointmentId_fkey" FOREIGN KEY ("appointmentId") REFERENCES "Booking"("id") ON DELETE CASCADE ON UPDATE CASCADE;
