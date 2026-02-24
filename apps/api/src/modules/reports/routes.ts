import { Router } from "express";
import { asyncHandler } from "../../lib/async-handler";
import { prisma } from "../../lib/prisma";
import { AuthedRequest, requireAuth, requireRoles } from "../../middleware/auth";

export const reportsRouter = Router();

reportsRouter.use(requireAuth, requireRoles("OWNER", "ADVISOR"));

reportsRouter.get(
  "/overview",
  asyncHandler(async (req, res) => {
    const user = (req as AuthedRequest).user;
    const garageId = user?.garageId;

    const [jobsByStatus, mechanicProductivity, repeatCustomers] = await Promise.all([
      prisma.jobCard.groupBy({
        by: ["status"],
        where: { garageId },
        _count: { id: true },
      }),
      prisma.jobCard.groupBy({
        by: ["assignedMechanicId"],
        where: { garageId, status: "DELIVERED" },
        _count: { id: true },
      }),
      prisma.vehicle.findMany({
        where: {
          jobCards: {
            some: { garageId },
          },
        },
        include: {
          jobCards: {
            where: { garageId },
            select: { id: true },
          },
        },
      }),
    ]);

    const repeatCount = repeatCustomers.filter((v) => v.jobCards.length > 1).length;
    const repeatPercent = repeatCustomers.length ? (repeatCount / repeatCustomers.length) * 100 : 0;

    res.json({
      jobsByStatus,
      mechanicProductivity,
      repeatCustomerPercent: Number(repeatPercent.toFixed(2)),
    });
  })
);
