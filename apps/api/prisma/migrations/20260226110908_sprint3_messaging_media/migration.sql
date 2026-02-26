-- CreateEnum
CREATE TYPE "MessageChannel" AS ENUM ('WHATSAPP', 'SMS');

-- CreateEnum
CREATE TYPE "MessageDeliveryStatus" AS ENUM ('PENDING', 'SENT', 'FAILED');

-- CreateTable
CREATE TABLE "MessageDeliveryLog" (
    "id" TEXT NOT NULL,
    "jobId" TEXT NOT NULL,
    "channel" "MessageChannel" NOT NULL,
    "status" "MessageDeliveryStatus" NOT NULL DEFAULT 'PENDING',
    "recipient" TEXT NOT NULL,
    "trackingLink" TEXT NOT NULL,
    "providerMessageId" TEXT,
    "errorMessage" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MessageDeliveryLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TrackingLinkEvent" (
    "id" TEXT NOT NULL,
    "jobId" TEXT NOT NULL,
    "userAgent" TEXT,
    "ipAddress" TEXT,
    "openedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TrackingLinkEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "MessageDeliveryLog_jobId_createdAt_idx" ON "MessageDeliveryLog"("jobId", "createdAt");

-- CreateIndex
CREATE INDEX "MessageDeliveryLog_channel_status_idx" ON "MessageDeliveryLog"("channel", "status");

-- CreateIndex
CREATE INDEX "TrackingLinkEvent_jobId_openedAt_idx" ON "TrackingLinkEvent"("jobId", "openedAt");

-- AddForeignKey
ALTER TABLE "MessageDeliveryLog" ADD CONSTRAINT "MessageDeliveryLog_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "JobCard"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TrackingLinkEvent" ADD CONSTRAINT "TrackingLinkEvent_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "JobCard"("id") ON DELETE CASCADE ON UPDATE CASCADE;
