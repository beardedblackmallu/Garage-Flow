-- CreateTable
CREATE TABLE "QCChecklist" (
    "id" TEXT NOT NULL,
    "jobId" TEXT NOT NULL,
    "issueResolved" BOOLEAN NOT NULL,
    "testDriveCompleted" BOOLEAN NOT NULL,
    "vehicleCleaned" BOOLEAN NOT NULL,
    "notes" TEXT,
    "checkedById" TEXT NOT NULL,
    "checkedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "QCChecklist_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MechanicTimerEntry" (
    "id" TEXT NOT NULL,
    "jobId" TEXT NOT NULL,
    "mechanicId" TEXT NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL,
    "endedAt" TIMESTAMP(3),
    "durationMinutes" INTEGER,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MechanicTimerEntry_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "QCChecklist_jobId_key" ON "QCChecklist"("jobId");

-- CreateIndex
CREATE INDEX "QCChecklist_checkedById_idx" ON "QCChecklist"("checkedById");

-- CreateIndex
CREATE INDEX "MechanicTimerEntry_jobId_mechanicId_idx" ON "MechanicTimerEntry"("jobId", "mechanicId");

-- CreateIndex
CREATE INDEX "MechanicTimerEntry_mechanicId_startedAt_idx" ON "MechanicTimerEntry"("mechanicId", "startedAt");

-- AddForeignKey
ALTER TABLE "QCChecklist" ADD CONSTRAINT "QCChecklist_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "JobCard"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QCChecklist" ADD CONSTRAINT "QCChecklist_checkedById_fkey" FOREIGN KEY ("checkedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MechanicTimerEntry" ADD CONSTRAINT "MechanicTimerEntry_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "JobCard"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MechanicTimerEntry" ADD CONSTRAINT "MechanicTimerEntry_mechanicId_fkey" FOREIGN KEY ("mechanicId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
