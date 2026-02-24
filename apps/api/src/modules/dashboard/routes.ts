import { Router } from "express";
import { JobStatus } from "@prisma/client";
import { asyncHandler } from "../../lib/async-handler";
import { prisma } from "../../lib/prisma";
import { AuthedRequest, requireAuth } from "../../middleware/auth";

export const dashboardRouter = Router();

dashboardRouter.get(
  "/summary",
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = (req as AuthedRequest).user;
    const garageId = user?.garageId;

    const [todayJobs, pendingApprovals, inProgress, delivered, revenueToday, revenueMTD] = await Promise.all([
      prisma.jobCard.count({ where: { garageId, checkinTime: { gte: new Date(new Date().setHours(0, 0, 0, 0)) } } }),
      prisma.jobCard.count({ where: { garageId, status: "AWAITING_APPROVAL" } }),
      prisma.jobCard.count({ where: { garageId, status: "IN_REPAIR" } }),
      prisma.jobCard.count({ where: { garageId, status: "DELIVERED" } }),
      prisma.invoice.aggregate({
        where: {
          job: {
            garageId,
            deliveryTime: { gte: new Date(new Date().setHours(0, 0, 0, 0)) },
          },
        },
        _count: { id: true },
      }),
      prisma.invoice.aggregate({
        where: {
          job: {
            garageId,
            deliveryTime: {
              gte: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
            },
          },
        },
        _count: { id: true },
      }),
    ]);

    res.json({
      todayJobs,
      pendingApprovals,
      inProgress,
      delivered,
      revenueToday: revenueToday._count.id,
      revenueMonthToDate: revenueMTD._count.id,
    });
  })
);

dashboardRouter.get(
  "/timeline/:trackingToken",
  asyncHandler(async (req, res) => {
    const job = await prisma.jobCard.findFirst({
      where: { trackingToken: req.params.trackingToken },
      include: {
        garage: { select: { name: true } },
        vehicle: {
          include: {
            customer: true,
          },
        },
        estimate: true,
        invoice: true,
        photos: true,
        statusLogs: {
          orderBy: { createdAt: "asc" },
        },
      },
    });

    if (!job) {
      return res.status(404).json({ message: "Tracking link invalid" });
    }

    res.json(job);
  })
);

export const JOB_STATUSES: JobStatus[] = [
  "CHECKED_IN",
  "AWAITING_APPROVAL",
  "IN_REPAIR",
  "QC",
  "READY_FOR_PICKUP",
  "DELIVERED",
];
