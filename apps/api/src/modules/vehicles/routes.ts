import { Router } from "express";
import { asyncHandler } from "../../lib/async-handler";
import { AppError } from "../../lib/errors";
import { prisma } from "../../lib/prisma";
import { AuthedRequest, requireAuth, requireGarageSetup, requireRoles } from "../../middleware/auth";

export const vehiclesRouter = Router();

vehiclesRouter.get(
  "/",
  requireAuth,
  requireGarageSetup,
  requireRoles("OWNER", "ADVISOR", "MECHANIC"),
  asyncHandler(async (req, res) => {
    const user = (req as AuthedRequest).user;
    if (!user?.garageId) {
      throw new AppError("Garage context missing", 400);
    }

    const vehicles = await prisma.vehicle.findMany({
      where: {
        OR: [
          { jobCards: { some: { garageId: user.garageId } } },
          { appointments: { some: { garageId: user.garageId } } },
        ],
      },
      include: {
        customer: {
          select: {
            id: true,
            name: true,
            phone: true,
          },
        },
      },
      orderBy: { updatedAt: "desc" },
    });

    res.json(vehicles);
  })
);
