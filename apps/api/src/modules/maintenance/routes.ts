import { ReminderStatus } from "@prisma/client";
import { Router } from "express";
import { z } from "zod";
import { asyncHandler } from "../../lib/async-handler";
import { AppError } from "../../lib/errors";
import { prisma } from "../../lib/prisma";
import { AuthedRequest, requireAuth, requireGarageSetup, requireRoles } from "../../middleware/auth";

const ruleSchema = z.object({
  serviceType: z.string().min(2),
  kmInterval: z.number().int().positive().optional(),
  timeIntervalDays: z.number().int().positive().optional(),
  estimatedCostLow: z.number().nonnegative().optional(),
  estimatedCostHigh: z.number().nonnegative().optional(),
  isActive: z.boolean().optional(),
});

const reminderStatusSchema = z.object({
  status: z.nativeEnum(ReminderStatus),
});

export const maintenanceRouter = Router();

maintenanceRouter.use(requireAuth, requireGarageSetup, requireRoles("OWNER", "ADVISOR"));

maintenanceRouter.get(
  "/rules",
  asyncHandler(async (req, res) => {
    const user = (req as AuthedRequest).user;
    const garageId = user?.garageId;
    if (!garageId) throw new AppError("Garage context missing", 400);

    const rules = await prisma.maintenanceRule.findMany({
      where: { garageId },
      orderBy: { createdAt: "desc" },
    });

    res.json(rules);
  })
);

maintenanceRouter.post(
  "/rules",
  asyncHandler(async (req, res) => {
    const user = (req as AuthedRequest).user;
    const garageId = user?.garageId;
    if (!garageId) throw new AppError("Garage context missing", 400);

    const body = ruleSchema.parse(req.body);

    if (!body.kmInterval && !body.timeIntervalDays) {
      throw new AppError("Provide kmInterval or timeIntervalDays", 400);
    }

    const created = await prisma.maintenanceRule.create({
      data: {
        garageId,
        serviceType: body.serviceType,
        kmInterval: body.kmInterval,
        timeIntervalDays: body.timeIntervalDays,
        estimatedCostLow: body.estimatedCostLow,
        estimatedCostHigh: body.estimatedCostHigh,
        isActive: body.isActive ?? true,
      },
    });

    res.status(201).json(created);
  })
);

maintenanceRouter.get(
  "/reminders",
  asyncHandler(async (req, res) => {
    const user = (req as AuthedRequest).user;
    const garageId = user?.garageId;
    if (!garageId) throw new AppError("Garage context missing", 400);

    const reminders = await prisma.reminder.findMany({
      where: { garageId },
      include: {
        vehicle: {
          include: {
            customer: {
              select: { id: true, name: true, phone: true },
            },
          },
        },
        rule: true,
      },
      orderBy: [{ dueDate: "asc" }, { createdAt: "desc" }],
    });

    res.json(reminders);
  })
);

maintenanceRouter.post(
  "/reminders/run-daily",
  asyncHandler(async (req, res) => {
    const user = (req as AuthedRequest).user;
    const garageId = user?.garageId;
    if (!garageId) throw new AppError("Garage context missing", 400);

    const [rules, vehicles] = await Promise.all([
      prisma.maintenanceRule.findMany({ where: { garageId, isActive: true } }),
      prisma.vehicle.findMany({
        where: { jobCards: { some: { garageId } } },
        include: {
          jobCards: {
            where: { garageId, status: "DELIVERED" },
            orderBy: { deliveryTime: "desc" },
            take: 1,
            select: { deliveryTime: true },
          },
        },
      }),
    ]);

    let createdCount = 0;
    const now = new Date();

    for (const rule of rules) {
      for (const vehicle of vehicles) {
        const existing = await prisma.reminder.findFirst({
          where: {
            garageId,
            vehicleId: vehicle.id,
            ruleId: rule.id,
            status: { in: ["UPCOMING", "OVERDUE", "SENT"] },
          },
        });

        if (existing) continue;

        const baseDate = vehicle.jobCards[0]?.deliveryTime ?? vehicle.createdAt;
        const dueDate = new Date(baseDate);
        dueDate.setDate(dueDate.getDate() + (rule.timeIntervalDays ?? 180));

        const status: ReminderStatus = dueDate <= now ? "OVERDUE" : "UPCOMING";

        await prisma.reminder.create({
          data: {
            garageId,
            vehicleId: vehicle.id,
            ruleId: rule.id,
            dueDate,
            status,
            channel: "PUSH",
          },
        });

        createdCount += 1;
      }
    }

    res.json({
      message: "Maintenance reminder generation completed",
      createdCount,
      scannedRules: rules.length,
      scannedVehicles: vehicles.length,
    });
  })
);

maintenanceRouter.post(
  "/reminders/:reminderId/status",
  asyncHandler(async (req, res) => {
    const user = (req as AuthedRequest).user;
    const garageId = user?.garageId;
    if (!garageId) throw new AppError("Garage context missing", 400);

    const reminderId = String(req.params.reminderId);
    const body = reminderStatusSchema.parse(req.body);

    const reminder = await prisma.reminder.findFirst({
      where: { id: reminderId, garageId },
      select: { id: true },
    });

    if (!reminder) throw new AppError("Reminder not found", 404);

    const updated = await prisma.reminder.update({
      where: { id: reminder.id },
      data: {
        status: body.status,
        sentAt: body.status === "SENT" ? new Date() : undefined,
        completedAt: body.status === "COMPLETED" ? new Date() : undefined,
      },
    });

    res.json(updated);
  })
);
