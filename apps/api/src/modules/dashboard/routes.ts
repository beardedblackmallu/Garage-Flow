import { Router } from "express";
import { JobStatus } from "@prisma/client";
import { asyncHandler } from "../../lib/async-handler";
import { prisma } from "../../lib/prisma";
import { AuthedRequest, requireAuth, requireGarageSetup } from "../../middleware/auth";

export const dashboardRouter = Router();

dashboardRouter.get(
  "/summary",
  requireAuth,
  requireGarageSetup,
  asyncHandler(async (req, res) => {
    const user = (req as AuthedRequest).user;
    const garageId = user?.garageId ?? undefined;

    const [todayJobs, pendingApprovals, inProgress, delivered, deliveredTodayCount, deliveredMtdCount] = await Promise.all([
      prisma.jobCard.count({ where: { garageId, checkinTime: { gte: new Date(new Date().setHours(0, 0, 0, 0)) } } }),
      prisma.jobCard.count({ where: { garageId, status: "AWAITING_APPROVAL" } }),
      prisma.jobCard.count({ where: { garageId, status: "IN_REPAIR" } }),
      prisma.jobCard.count({ where: { garageId, status: "DELIVERED" } }),
      prisma.invoice.count({
        where: {
          job: {
            garageId,
            deliveryTime: { gte: new Date(new Date().setHours(0, 0, 0, 0)) },
          },
        },
      }),
      prisma.invoice.count({
        where: {
          job: {
            garageId,
            deliveryTime: {
              gte: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
            },
          },
        },
      }),
    ]);

    res.json({
      todayJobs,
      pendingApprovals,
      inProgress,
      delivered,
      revenueToday: deliveredTodayCount,
      revenueMonthToDate: deliveredMtdCount,
    });
  })
);

dashboardRouter.get(
  "/timeline/:trackingToken",
  asyncHandler(async (req, res) => {
    const trackingToken = String(req.params.trackingToken);

    const job = await prisma.jobCard.findFirst({
      where: { trackingToken },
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
        messageDeliveryLogs: {
          orderBy: { createdAt: "desc" },
          take: 5,
        },
      },
    });

    if (!job) {
      return res.status(404).json({ message: "Tracking link invalid" });
    }

    const forwardedFor = req.headers["x-forwarded-for"];
    const ipAddress = typeof forwardedFor === "string" ? forwardedFor.split(",")[0]?.trim() : req.ip;

    await prisma.trackingLinkEvent.create({
      data: {
        jobId: job.id,
        userAgent: req.headers["user-agent"] || null,
        ipAddress: ipAddress || null,
      },
    });

    const [openCount, lastOpen] = await Promise.all([
      prisma.trackingLinkEvent.count({ where: { jobId: job.id } }),
      prisma.trackingLinkEvent.findFirst({ where: { jobId: job.id }, orderBy: { openedAt: "desc" } }),
    ]);

    res.json({
      ...job,
      trackingMetrics: {
        openCount,
        lastOpenedAt: lastOpen?.openedAt ?? null,
      },
    });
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
