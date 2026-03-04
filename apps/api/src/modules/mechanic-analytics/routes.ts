import { Router } from "express";
import { asyncHandler } from "../../lib/async-handler";
import { AppError } from "../../lib/errors";
import { prisma } from "../../lib/prisma";
import { AuthedRequest, requireAuth, requireGarageSetup, requireRoles } from "../../middleware/auth";

export const mechanicAnalyticsRouter = Router();

mechanicAnalyticsRouter.use(requireAuth, requireGarageSetup, requireRoles("OWNER", "ADVISOR"));

mechanicAnalyticsRouter.get(
  "/leaderboard",
  asyncHandler(async (req, res) => {
    const user = (req as AuthedRequest).user;
    const garageId = user?.garageId;
    if (!garageId) throw new AppError("Garage context missing", 400);

    const mechanics = await prisma.user.findMany({
      where: { garageId, role: "MECHANIC" },
      select: {
        id: true,
        name: true,
        assignedJobs: {
          where: { garageId },
          select: {
            id: true,
            status: true,
            estimate: { select: { total: true } },
            statusLogs: {
              where: { toStatus: "IN_REPAIR" },
              orderBy: { createdAt: "asc" },
              select: { createdAt: true },
            },
          },
        },
        timerEntries: {
          where: {
            job: { garageId },
            durationMinutes: { not: null },
          },
          select: { durationMinutes: true },
        },
      },
    });

    const leaderboard = mechanics
      .map((m) => {
        const jobsCompleted = m.assignedJobs.filter((j) => j.status === "DELIVERED").length;
        const totalMinutes = m.timerEntries.reduce((sum, t) => sum + (t.durationMinutes ?? 0), 0);
        const avgRepairTimeMinutes = jobsCompleted > 0 ? Math.round(totalMinutes / jobsCompleted) : 0;
        const revenueGenerated = m.assignedJobs.reduce((sum, j) => sum + Number(j.estimate?.total ?? 0), 0);

        const reworkJobs = m.assignedJobs.filter((j) => j.statusLogs.length > 1).length;
        const reworkRate = jobsCompleted > 0 ? Number(((reworkJobs / jobsCompleted) * 100).toFixed(2)) : 0;

        return {
          mechanicId: m.id,
          mechanicName: m.name,
          jobsCompleted,
          avgRepairTimeMinutes,
          revenueGenerated: Number(revenueGenerated.toFixed(2)),
          reworkRate,
          score: Number((jobsCompleted * 5 + revenueGenerated / 1000 - reworkRate).toFixed(2)),
        };
      })
      .sort((a, b) => b.score - a.score)
      .map((item, index) => ({ ...item, rank: index + 1 }));

    res.json({ leaderboard });
  })
);
