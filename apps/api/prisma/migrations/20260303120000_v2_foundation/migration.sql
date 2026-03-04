-- GarageOS v2 foundation schema skeleton

DO $$ BEGIN
  ALTER TYPE "JobStatus" ADD VALUE IF NOT EXISTS 'APPOINTMENT_SCHEDULED';
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  ALTER TYPE "JobStatus" ADD VALUE IF NOT EXISTS 'VEHICLE_ARRIVED';
EXCEPTION WHEN duplicate_object THEN null; END $$;

-- Garage capacity settings
ALTER TABLE "Garage"
  ADD COLUMN IF NOT EXISTS "workingHoursStart" TEXT,
  ADD COLUMN IF NOT EXISTS "workingHoursEnd" TEXT,
  ADD COLUMN IF NOT EXISTS "maxCarsPerHour" INTEGER,
  ADD COLUMN IF NOT EXISTS "maxCarsPerDay" INTEGER;

-- Job financial metrics for revenue/margin analytics
ALTER TABLE "JobCard"
  ADD COLUMN IF NOT EXISTS "totalCost" DECIMAL(10,2),
  ADD COLUMN IF NOT EXISTS "partsCost" DECIMAL(10,2),
  ADD COLUMN IF NOT EXISTS "labourCost" DECIMAL(10,2),
  ADD COLUMN IF NOT EXISTS "marginPercentage" DECIMAL(5,2);

DO $$ BEGIN
  CREATE TYPE "AppointmentStatus" AS ENUM ('SCHEDULED','ARRIVED','CANCELLED','COMPLETED');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE "ReminderStatus" AS ENUM ('UPCOMING','OVERDUE','SENT','COMPLETED','DISMISSED');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE "ReminderChannel" AS ENUM ('PUSH','SMS');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE "PackagePurchaseStatus" AS ENUM ('ACTIVE','EXPIRED','CANCELLED');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE "OtpPurpose" AS ENUM ('LOGIN','ACCOUNT_LINK');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE "OtpStatus" AS ENUM ('PENDING','VERIFIED','EXPIRED','FAILED');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

CREATE TABLE IF NOT EXISTS "Appointment" (
  "id" TEXT PRIMARY KEY,
  "garageId" TEXT NOT NULL,
  "vehicleId" TEXT NOT NULL,
  "advisorId" TEXT,
  "serviceType" TEXT NOT NULL,
  "startTime" TIMESTAMP(3) NOT NULL,
  "expectedDuration" INTEGER NOT NULL,
  "status" "AppointmentStatus" NOT NULL DEFAULT 'SCHEDULED',
  "notes" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Appointment_garageId_fkey" FOREIGN KEY ("garageId") REFERENCES "Garage"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "Appointment_vehicleId_fkey" FOREIGN KEY ("vehicleId") REFERENCES "Vehicle"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "Appointment_advisorId_fkey" FOREIGN KEY ("advisorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "Appointment_garageId_startTime_idx" ON "Appointment"("garageId", "startTime");
CREATE INDEX IF NOT EXISTS "Appointment_vehicleId_startTime_idx" ON "Appointment"("vehicleId", "startTime");
CREATE INDEX IF NOT EXISTS "Appointment_status_startTime_idx" ON "Appointment"("status", "startTime");

CREATE TABLE IF NOT EXISTS "MaintenanceRule" (
  "id" TEXT PRIMARY KEY,
  "garageId" TEXT NOT NULL,
  "serviceType" TEXT NOT NULL,
  "kmInterval" INTEGER,
  "timeIntervalDays" INTEGER,
  "estimatedCostLow" DECIMAL(10,2),
  "estimatedCostHigh" DECIMAL(10,2),
  "isActive" BOOLEAN NOT NULL DEFAULT TRUE,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "MaintenanceRule_garageId_fkey" FOREIGN KEY ("garageId") REFERENCES "Garage"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "MaintenanceRule_garageId_serviceType_idx" ON "MaintenanceRule"("garageId", "serviceType");

CREATE TABLE IF NOT EXISTS "Reminder" (
  "id" TEXT PRIMARY KEY,
  "garageId" TEXT NOT NULL,
  "vehicleId" TEXT NOT NULL,
  "ruleId" TEXT NOT NULL,
  "dueDate" TIMESTAMP(3) NOT NULL,
  "status" "ReminderStatus" NOT NULL DEFAULT 'UPCOMING',
  "channel" "ReminderChannel" NOT NULL DEFAULT 'PUSH',
  "sentAt" TIMESTAMP(3),
  "completedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Reminder_garageId_fkey" FOREIGN KEY ("garageId") REFERENCES "Garage"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "Reminder_vehicleId_fkey" FOREIGN KEY ("vehicleId") REFERENCES "Vehicle"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "Reminder_ruleId_fkey" FOREIGN KEY ("ruleId") REFERENCES "MaintenanceRule"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "Reminder_garageId_dueDate_idx" ON "Reminder"("garageId", "dueDate");
CREATE INDEX IF NOT EXISTS "Reminder_vehicleId_dueDate_idx" ON "Reminder"("vehicleId", "dueDate");
CREATE INDEX IF NOT EXISTS "Reminder_status_dueDate_idx" ON "Reminder"("status", "dueDate");

CREATE TABLE IF NOT EXISTS "CustomerAccount" (
  "id" TEXT PRIMARY KEY,
  "customerId" TEXT NOT NULL UNIQUE,
  "phone" TEXT NOT NULL UNIQUE,
  "pushToken" TEXT,
  "lastLoginAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "CustomerAccount_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS "CustomerOtpCode" (
  "id" TEXT PRIMARY KEY,
  "accountId" TEXT NOT NULL,
  "otpHash" TEXT NOT NULL,
  "purpose" "OtpPurpose" NOT NULL DEFAULT 'LOGIN',
  "status" "OtpStatus" NOT NULL DEFAULT 'PENDING',
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "verifiedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CustomerOtpCode_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "CustomerAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "CustomerOtpCode_accountId_status_idx" ON "CustomerOtpCode"("accountId", "status");
CREATE INDEX IF NOT EXISTS "CustomerOtpCode_expiresAt_idx" ON "CustomerOtpCode"("expiresAt");

CREATE TABLE IF NOT EXISTS "VehicleHealthSnapshot" (
  "id" TEXT PRIMARY KEY,
  "vehicleId" TEXT NOT NULL,
  "healthScore" INTEGER NOT NULL,
  "serviceFrequencyScore" INTEGER NOT NULL,
  "openIssuesScore" INTEGER NOT NULL,
  "ageScore" INTEGER NOT NULL,
  "maintenanceScore" INTEGER NOT NULL,
  "calculatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "VehicleHealthSnapshot_vehicleId_fkey" FOREIGN KEY ("vehicleId") REFERENCES "Vehicle"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "VehicleHealthSnapshot_vehicleId_calculatedAt_idx" ON "VehicleHealthSnapshot"("vehicleId", "calculatedAt");

CREATE TABLE IF NOT EXISTS "ServicePackage" (
  "id" TEXT PRIMARY KEY,
  "garageId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "includedServices" TEXT[] NOT NULL,
  "validityMonths" INTEGER,
  "validityKm" INTEGER,
  "price" DECIMAL(10,2) NOT NULL,
  "maxVisits" INTEGER NOT NULL,
  "isActive" BOOLEAN NOT NULL DEFAULT TRUE,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ServicePackage_garageId_fkey" FOREIGN KEY ("garageId") REFERENCES "Garage"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "ServicePackage_garageId_isActive_idx" ON "ServicePackage"("garageId", "isActive");

CREATE TABLE IF NOT EXISTS "CustomerPackage" (
  "id" TEXT PRIMARY KEY,
  "customerId" TEXT NOT NULL,
  "packageId" TEXT NOT NULL,
  "vehicleId" TEXT,
  "purchaseDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "expiryDate" TIMESTAMP(3) NOT NULL,
  "visitsRemaining" INTEGER NOT NULL,
  "status" "PackagePurchaseStatus" NOT NULL DEFAULT 'ACTIVE',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "CustomerPackage_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "CustomerPackage_packageId_fkey" FOREIGN KEY ("packageId") REFERENCES "ServicePackage"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "CustomerPackage_vehicleId_fkey" FOREIGN KEY ("vehicleId") REFERENCES "Vehicle"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "CustomerPackage_customerId_status_idx" ON "CustomerPackage"("customerId", "status");
CREATE INDEX IF NOT EXISTS "CustomerPackage_packageId_status_idx" ON "CustomerPackage"("packageId", "status");

CREATE TABLE IF NOT EXISTS "CustomerPackageUsage" (
  "id" TEXT PRIMARY KEY,
  "customerPackageId" TEXT NOT NULL,
  "jobId" TEXT,
  "usedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "note" TEXT,
  CONSTRAINT "CustomerPackageUsage_customerPackageId_fkey" FOREIGN KEY ("customerPackageId") REFERENCES "CustomerPackage"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "CustomerPackageUsage_customerPackageId_usedAt_idx" ON "CustomerPackageUsage"("customerPackageId", "usedAt");

CREATE TABLE IF NOT EXISTS "MechanicDailyStat" (
  "id" TEXT PRIMARY KEY,
  "garageId" TEXT NOT NULL,
  "mechanicId" TEXT NOT NULL,
  "statDate" TIMESTAMP(3) NOT NULL,
  "jobsCompleted" INTEGER NOT NULL DEFAULT 0,
  "avgRepairMins" INTEGER NOT NULL DEFAULT 0,
  "revenueGenerated" DECIMAL(10,2) NOT NULL DEFAULT 0,
  "reworkRate" DECIMAL(5,2) NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "MechanicDailyStat_garageId_fkey" FOREIGN KEY ("garageId") REFERENCES "Garage"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "MechanicDailyStat_mechanicId_fkey" FOREIGN KEY ("mechanicId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "MechanicDailyStat_garageId_mechanicId_statDate_key" ON "MechanicDailyStat"("garageId", "mechanicId", "statDate");
CREATE INDEX IF NOT EXISTS "MechanicDailyStat_garageId_statDate_idx" ON "MechanicDailyStat"("garageId", "statDate");
