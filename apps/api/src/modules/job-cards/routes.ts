import { Router } from "express";
import { JobStatus, Prisma } from "@prisma/client";
import { z } from "zod";
import { asyncHandler } from "../../lib/async-handler";
import { AppError } from "../../lib/errors";
import { generateJobCode, generateTrackingToken } from "../../lib/id";
import { prisma } from "../../lib/prisma";
import { canTransition } from "../../lib/status-machine";
import { AuthedRequest, requireAuth, requireRoles } from "../../middleware/auth";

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
  toStatus: z.enum(["AWAITING_APPROVAL", "IN_REPAIR", "QC", "READY_FOR_PICKUP", "DELIVERED"]),
  note: z.string().optional(),
});

const assignMechanicSchema = z.object({
  mechanicId: z.string().min(4),
});

export const jobCardsRouter = Router();

jobCardsRouter.post(
  "/check-in",
  requireAuth,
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

    res.status(201).json({
      jobId: job.id,
      jobCode: job.jobCode,
      status: job.status,
      trackingLink,
      message: "Tracking link ready for SMS/WhatsApp delivery",
    });
  })
);

jobCardsRouter.get(
  "/",
  requireAuth,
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
      },
      orderBy: { createdAt: "desc" },
    });

    res.json(jobs);
  })
);

jobCardsRouter.post(
  "/:jobId/assign-mechanic",
  requireAuth,
  requireRoles("ADVISOR", "OWNER"),
  asyncHandler(async (req, res) => {
    const body = assignMechanicSchema.parse(req.body);
    const jobId = req.params.jobId;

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
  asyncHandler(async (req, res) => {
    const body = updateStatusSchema.parse(req.body);
    const user = (req as AuthedRequest).user;

    const job = await prisma.jobCard.findUnique({ where: { id: req.params.jobId } });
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
  "/:jobId/photos",
  requireAuth,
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
        jobId: req.params.jobId,
        imageUrl: body.imageUrl,
        stage: body.stage,
      },
    });

    res.status(201).json(photo);
  })
);
