import { Router } from "express";
import { z } from "zod";
import { asyncHandler } from "../../lib/async-handler";
import { prisma } from "../../lib/prisma";
import { requireAuth, requireRoles } from "../../middleware/auth";

const statusSchema = z.object({
  status: z.enum(["APPROVED", "REJECTED", "SUSPENDED"]),
});

export const adminRouter = Router();

adminRouter.use(requireAuth, requireRoles("PLATFORM_ADMIN"));

adminRouter.get(
  "/garages",
  asyncHandler(async (_req, res) => {
    const garages = await prisma.garage.findMany({
      include: {
        _count: {
          select: {
            jobCards: true,
            users: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    res.json(garages);
  })
);

adminRouter.post(
  "/garages/:id/status",
  asyncHandler(async (req, res) => {
    const body = statusSchema.parse(req.body);
    const updated = await prisma.garage.update({
      where: { id: String(req.params.id) },
      data: {
        status: body.status,
        subscriptionStatus: body.status === "SUSPENDED" ? "SUSPENDED" : undefined,
      },
    });

    res.json(updated);
  })
);

adminRouter.get(
  "/metrics",
  asyncHandler(async (_req, res) => {
    const [activeGarages, activeJobs, deliveredJobs] = await Promise.all([
      prisma.garage.count({ where: { status: "APPROVED" } }),
      prisma.jobCard.count({ where: { status: { in: ["CHECKED_IN", "IN_REPAIR", "QC"] } } }),
      prisma.jobCard.count({ where: { status: "DELIVERED" } }),
    ]);

    res.json({
      activeGarages,
      activeJobs,
      deliveredJobs,
    });
  })
);
