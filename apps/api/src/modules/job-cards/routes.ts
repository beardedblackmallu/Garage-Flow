import { Router } from "express";
import { JobStatus, Prisma } from "@prisma/client";
import { z } from "zod";
import { asyncHandler } from "../../lib/async-handler";
import { AppError } from "../../lib/errors";
import { generateJobCode, generateTrackingToken } from "../../lib/id";
import { prisma } from "../../lib/prisma";
import { sendTrackingLinkWithFallback } from "../messaging/service";
import { canTransition } from "../../lib/status-machine";
import { AuthedRequest, requireAuth, requireGarageSetup, requireRoles } from "../../middleware/auth";

const checkinSchema = z.object({
  customerName: z.string().min(2),
  customerPhone: z.string().min(8),
  vehicleNumber: z.string().min(4),
  make: z.string().min(1),
  model: z.string().min(1),
  odometerReading: z.number().int().nonnegative(),
  issuesReported: z.string().min(3),
  photos: z.array(z.string().url()).min(2),
  fuelLevel: z.string().min(1),
  accessoriesChecklist: z.array(z.string().min(1)).min(1),
});

const updateStatusSchema = z.object({
  toStatus: z.enum(["VEHICLE_ARRIVED", "CHECKED_IN", "AWAITING_APPROVAL", "IN_REPAIR", "QC", "READY_FOR_PICKUP", "DELIVERED"]),
  note: z.string().optional(),
});

const assignMechanicSchema = z.object({
  mechanicId: z.string().min(4),
});

const timerActionSchema = z.object({
  action: z.enum(["START", "PAUSE", "COMPLETE"]),
  note: z.string().optional(),
});

const qcChecklistSchema = z.object({
  issueResolved: z.boolean(),
  testDriveCompleted: z.boolean(),
  vehicleCleaned: z.boolean(),
  notes: z.string().optional(),
});

export const jobCardsRouter = Router();

jobCardsRouter.post(
  "/check-in",
  requireAuth,
  requireGarageSetup,
  requireRoles("ADVISOR", "OWNER"),
  asyncHandler(async (req, res) => {
    const body = checkinSchema.parse(req.body);
    const user = (req as AuthedRequest).user;

    if (!user?.garageId) {
      throw new AppError("Garage context missing", 400);
    }

    const customer = await prisma.customer.upsert({
      where: { phone: body.customerPhone },
      update: { name: body.customerName },
      create: { name: body.customerName, phone: body.customerPhone },
    });

    const vehicle = await prisma.vehicle.upsert({
      where: { numberPlate: body.vehicleNumber },
      update: {
        make: body.make,
        model: body.model,
        odometerReading: body.odometerReading,
      },
      create: {
        customerId: customer.id,
        numberPlate: body.vehicleNumber,
        make: body.make,
        model: body.model,
        odometerReading: body.odometerReading,
      },
    });

    const job = await prisma.jobCard.create({
      data: {
        jobCode: generateJobCode(),
        garageId: user.garageId,
        vehicleId: vehicle.id,
        status: "CHECKED_IN",
        customerIssues: body.issuesReported,
        fuelLevel: body.fuelLevel,
        accessoriesChecklist: body.accessoriesChecklist,
        checkinTime: new Date(),
        trackingToken: generateTrackingToken(),
        photos: {
          createMany: {
            data: body.photos.map((imageUrl) => ({
              imageUrl,
              stage: "CHECKIN",
            })),
          },
        },
        statusLogs: {
          create: {
            fromStatus: null,
            toStatus: "CHECKED_IN",
            changedById: user.id,
            note: "Vehicle check-in completed",
          },
        },
      },
      include: {
        vehicle: true,
      },
    });

    const trackingLink = `${process.env.APP_BASE_URL}/track/${job.trackingToken}`;

    const deliveryAttempts = await sendTrackingLinkWithFallback({
      jobId: job.id,
      recipient: customer.phone,
      trackingLink,
    });

    res.status(201).json({
      jobId: job.id,
      jobCode: job.jobCode,
      status: job.status,
      trackingLink,
      deliveryAttempts,
      message: "Tracking link delivery attempted via WhatsApp/SMS",
    });
  })
);

jobCardsRouter.get(
  "/",
  requireAuth,
  requireGarageSetup,
  asyncHandler(async (req, res) => {
    const user = (req as AuthedRequest).user;
    const status = req.query.status as JobStatus | undefined;

    const where: Prisma.JobCardWhereInput = {
      garageId: user?.garageId ?? undefined,
      ...(status ? { status } : {}),
      ...(user?.role === "MECHANIC" ? { assignedMechanicId: user.id } : {}),
    };

    const jobs = await prisma.jobCard.findMany({
      where,
      include: {
        vehicle: {
          include: { customer: true },
        },
        estimate: true,
        qcChecklist: true,
        timerEntries: {
          orderBy: { startedAt: "desc" },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    res.json(jobs);
  })
);

jobCardsRouter.post(
  "/:jobId/assign-mechanic",
  requireAuth,
  requireGarageSetup,
  requireRoles("ADVISOR", "OWNER"),
  asyncHandler(async (req, res) => {
    const body = assignMechanicSchema.parse(req.body);
    const jobId = String(req.params.jobId);

    const mechanic = await prisma.user.findFirst({
      where: {
        id: body.mechanicId,
        role: "MECHANIC",
      },
    });

    if (!mechanic) {
      throw new AppError("Mechanic not found", 404);
    }

    const updated = await prisma.jobCard.update({
      where: { id: jobId },
      data: { assignedMechanicId: mechanic.id },
    });

    res.json(updated);
  })
);

jobCardsRouter.post(
  "/:jobId/status",
  requireAuth,
  requireGarageSetup,
  asyncHandler(async (req, res) => {
    const body = updateStatusSchema.parse(req.body);
    const user = (req as AuthedRequest).user;

    const job = await prisma.jobCard.findUnique({ where: { id: String(req.params.jobId) } });
    if (!job) {
      throw new AppError("Job not found", 404);
    }

    if (!canTransition(job.status, body.toStatus)) {
      throw new AppError(`Invalid transition from ${job.status} to ${body.toStatus}`, 400);
    }

    const updated = await prisma.jobCard.update({
      where: { id: job.id },
      data: {
        status: body.toStatus,
        deliveryTime: body.toStatus === "DELIVERED" ? new Date() : undefined,
      },
    });

    await prisma.jobStatusLog.create({
      data: {
        jobId: job.id,
        fromStatus: job.status,
        toStatus: body.toStatus,
        changedById: user!.id,
        note: body.note,
      },
    });

    res.json(updated);
  })
);

jobCardsRouter.post(
  "/:jobId/timer",
  requireAuth,
  requireGarageSetup,
  requireRoles("MECHANIC"),
  asyncHandler(async (req, res) => {
    const body = timerActionSchema.parse(req.body);
    const user = (req as AuthedRequest).user;
    const jobId = String(req.params.jobId);

    const job = await prisma.jobCard.findUnique({ where: { id: jobId } });
    if (!job) {
      throw new AppError("Job not found", 404);
    }

    if (job.assignedMechanicId !== user?.id) {
      throw new AppError("Timer actions are only allowed on your assigned jobs", 403);
    }

    if (body.action === "START") {
      const active = await prisma.mechanicTimerEntry.findFirst({
        where: {
          jobId,
          mechanicId: user.id,
          endedAt: null,
        },
      });

      if (active) {
        throw new AppError("Timer already running", 400);
      }

      const entry = await prisma.mechanicTimerEntry.create({
        data: {
          jobId,
          mechanicId: user.id,
          startedAt: new Date(),
          note: body.note,
        },
      });

      return res.status(201).json(entry);
    }

    const active = await prisma.mechanicTimerEntry.findFirst({
      where: {
        jobId,
        mechanicId: user!.id,
        endedAt: null,
      },
      orderBy: { startedAt: "desc" },
    });

    if (!active) {
      throw new AppError("No active timer found", 400);
    }

    const endedAt = new Date();
    const durationMinutes = Math.max(1, Math.round((endedAt.getTime() - active.startedAt.getTime()) / 60000));

    const entry = await prisma.mechanicTimerEntry.update({
      where: { id: active.id },
      data: {
        endedAt,
        durationMinutes,
        note: body.note ?? active.note,
      },
    });

    if (body.action === "COMPLETE" && job.status === "IN_REPAIR") {
      await prisma.jobCard.update({
        where: { id: job.id },
        data: { status: "QC" },
      });

      await prisma.jobStatusLog.create({
        data: {
          jobId: job.id,
          fromStatus: job.status,
          toStatus: "QC",
          changedById: user!.id,
          note: "Mechanic marked repair complete",
        },
      });
    }

    res.json(entry);
  })
);

jobCardsRouter.post(
  "/:jobId/qc-checklist",
  requireAuth,
  requireGarageSetup,
  requireRoles("OWNER", "ADVISOR", "MECHANIC"),
  asyncHandler(async (req, res) => {
    const body = qcChecklistSchema.parse(req.body);
    const user = (req as AuthedRequest).user;
    const jobId = String(req.params.jobId);

    const job = await prisma.jobCard.findUnique({ where: { id: jobId } });
    if (!job) {
      throw new AppError("Job not found", 404);
    }

    const checklist = await prisma.qCChecklist.upsert({
      where: { jobId },
      update: {
        issueResolved: body.issueResolved,
        testDriveCompleted: body.testDriveCompleted,
        vehicleCleaned: body.vehicleCleaned,
        notes: body.notes,
        checkedById: user!.id,
        checkedAt: new Date(),
      },
      create: {
        jobId,
        issueResolved: body.issueResolved,
        testDriveCompleted: body.testDriveCompleted,
        vehicleCleaned: body.vehicleCleaned,
        notes: body.notes,
        checkedById: user!.id,
      },
    });

    res.status(201).json(checklist);
  })
);

jobCardsRouter.post(
  "/:jobId/photos",
  requireAuth,
  requireGarageSetup,
  requireRoles("MECHANIC", "ADVISOR", "OWNER"),
  asyncHandler(async (req, res) => {
    const body = z
      .object({
        imageUrl: z.string().url(),
        stage: z.enum(["REPAIR", "QC", "CHECKIN"]),
      })
      .parse(req.body);

    const photo = await prisma.photo.create({
      data: {
        jobId: String(req.params.jobId),
        imageUrl: body.imageUrl,
        stage: body.stage,
      },
    });

    res.status(201).json(photo);
  })
);
