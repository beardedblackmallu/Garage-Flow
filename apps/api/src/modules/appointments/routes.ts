import { AppointmentStatus, Prisma } from "@prisma/client";
import { Router } from "express";
import { z } from "zod";
import { asyncHandler } from "../../lib/async-handler";
import { AppError } from "../../lib/errors";
import { prisma } from "../../lib/prisma";
import { AuthedRequest, requireAuth, requireGarageSetup, requireRoles } from "../../middleware/auth";

const DEFAULT_START = "09:00";
const DEFAULT_END = "18:00";
const DEFAULT_DURATION = 60;

const settingsSchema = z.object({
  workingHoursStart: z.string().regex(/^\d{2}:\d{2}$/),
  workingHoursEnd: z.string().regex(/^\d{2}:\d{2}$/),
  maxCarsPerHour: z.number().int().positive(),
  maxCarsPerDay: z.number().int().positive(),
});

const createAppointmentSchema = z.object({
  vehicleId: z.string().min(4),
  serviceType: z.string().min(2),
  startTime: z.coerce.date(),
  expectedDuration: z.number().int().min(15).max(8 * 60).default(DEFAULT_DURATION),
  notes: z.string().max(500).optional(),
});

const querySlotsSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  durationMinutes: z.coerce.number().int().min(15).max(8 * 60).default(DEFAULT_DURATION),
});

const updateStatusSchema = z.object({
  status: z.nativeEnum(AppointmentStatus),
});

function parseTimeToMinutes(value: string) {
  const [hours, minutes] = value.split(":").map(Number);
  return hours * 60 + minutes;
}

function buildDateTime(date: Date, hhmm: string) {
  const [h, m] = hhmm.split(":").map(Number);
  const next = new Date(date);
  next.setHours(h, m, 0, 0);
  return next;
}

function dayBounds(dateString: string) {
  const date = new Date(`${dateString}T00:00:00`);
  const start = new Date(date);
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(end.getDate() + 1);
  return { start, end };
}

function overlaps(startA: Date, endA: Date, startB: Date, endB: Date) {
  return startA < endB && startB < endA;
}

async function resolveGarageConfig(garageId: string) {
  const garage = await prisma.garage.findUnique({
    where: { id: garageId },
    select: {
      id: true,
      serviceBays: true,
      workingHoursStart: true,
      workingHoursEnd: true,
      maxCarsPerHour: true,
      maxCarsPerDay: true,
    },
  });

  if (!garage) {
    throw new AppError("Garage not found", 404);
  }

  return {
    ...garage,
    workingHoursStart: garage.workingHoursStart ?? DEFAULT_START,
    workingHoursEnd: garage.workingHoursEnd ?? DEFAULT_END,
    maxCarsPerHour: garage.maxCarsPerHour ?? Math.max(1, garage.serviceBays),
    maxCarsPerDay: garage.maxCarsPerDay ?? Math.max(garage.serviceBays * 8, 1),
  };
}

async function assertCapacity(input: {
  garageId: string;
  startTime: Date;
  expectedDuration: number;
  excludeAppointmentId?: string;
}) {
  const cfg = await resolveGarageConfig(input.garageId);
  const start = input.startTime;
  const end = new Date(start.getTime() + input.expectedDuration * 60000);

  const slotMinute = start.getHours() * 60 + start.getMinutes();
  const dayStartMinute = parseTimeToMinutes(cfg.workingHoursStart);
  const dayEndMinute = parseTimeToMinutes(cfg.workingHoursEnd);

  if (slotMinute < dayStartMinute || slotMinute >= dayEndMinute) {
    throw new AppError("Appointment time is outside working hours", 400);
  }

  if (end.getHours() * 60 + end.getMinutes() > dayEndMinute) {
    throw new AppError("Expected duration crosses working hours boundary", 400);
  }

  const dayStart = new Date(start);
  dayStart.setHours(0, 0, 0, 0);
  const dayEnd = new Date(dayStart);
  dayEnd.setDate(dayEnd.getDate() + 1);

  const activeStatuses: AppointmentStatus[] = ["SCHEDULED", "ARRIVED"];

  const whereBase: Prisma.AppointmentWhereInput = {
    garageId: input.garageId,
    status: { in: activeStatuses },
    ...(input.excludeAppointmentId ? { id: { not: input.excludeAppointmentId } } : {}),
  };

  const [dayCount, sameHourCount, dayAppointments] = await Promise.all([
    prisma.appointment.count({
      where: {
        ...whereBase,
        startTime: { gte: dayStart, lt: dayEnd },
      },
    }),
    prisma.appointment.count({
      where: {
        ...whereBase,
        startTime: {
          gte: new Date(start.getFullYear(), start.getMonth(), start.getDate(), start.getHours(), 0, 0, 0),
          lt: new Date(start.getFullYear(), start.getMonth(), start.getDate(), start.getHours() + 1, 0, 0, 0),
        },
      },
    }),
    prisma.appointment.findMany({
      where: {
        ...whereBase,
        startTime: { gte: dayStart, lt: dayEnd },
      },
      select: { startTime: true, expectedDuration: true },
    }),
  ]);

  const overlapCount = dayAppointments.filter((apt) => {
    const aptEnd = new Date(apt.startTime.getTime() + apt.expectedDuration * 60000);
    return overlaps(start, end, apt.startTime, aptEnd);
  }).length;

  if (dayCount >= cfg.maxCarsPerDay) {
    throw new AppError("Daily capacity reached for this garage", 409);
  }

  if (sameHourCount >= cfg.maxCarsPerHour) {
    throw new AppError("Hourly slot capacity reached", 409);
  }

  if (overlapCount >= cfg.serviceBays) {
    throw new AppError("No bay available for selected time window", 409);
  }

  return {
    dayCount,
    sameHourCount,
    overlapCount,
    config: cfg,
  };
}

export const appointmentsRouter = Router();

appointmentsRouter.get(
  "/settings",
  requireAuth,
  requireGarageSetup,
  requireRoles("OWNER", "ADVISOR"),
  asyncHandler(async (req, res) => {
    const user = (req as AuthedRequest).user;
    if (!user?.garageId) {
      throw new AppError("Garage context missing", 400);
    }

    const cfg = await resolveGarageConfig(user.garageId);
    res.json(cfg);
  })
);

appointmentsRouter.post(
  "/settings",
  requireAuth,
  requireGarageSetup,
  requireRoles("OWNER"),
  asyncHandler(async (req, res) => {
    const user = (req as AuthedRequest).user;
    if (!user?.garageId) {
      throw new AppError("Garage context missing", 400);
    }

    const body = settingsSchema.parse(req.body);

    if (parseTimeToMinutes(body.workingHoursStart) >= parseTimeToMinutes(body.workingHoursEnd)) {
      throw new AppError("Working hours start must be before end", 400);
    }

    const updated = await prisma.garage.update({
      where: { id: user.garageId },
      data: body,
      select: {
        id: true,
        workingHoursStart: true,
        workingHoursEnd: true,
        maxCarsPerHour: true,
        maxCarsPerDay: true,
        serviceBays: true,
      },
    });

    res.json(updated);
  })
);

appointmentsRouter.get(
  "/slots",
  requireAuth,
  requireGarageSetup,
  requireRoles("OWNER", "ADVISOR"),
  asyncHandler(async (req, res) => {
    const user = (req as AuthedRequest).user;
    if (!user?.garageId) {
      throw new AppError("Garage context missing", 400);
    }

    const query = querySlotsSchema.parse(req.query);
    const cfg = await resolveGarageConfig(user.garageId);
    const { start, end } = dayBounds(query.date);

    const appointments = await prisma.appointment.findMany({
      where: {
        garageId: user.garageId,
        status: { in: ["SCHEDULED", "ARRIVED"] },
        startTime: { gte: start, lt: end },
      },
      select: {
        startTime: true,
        expectedDuration: true,
      },
      orderBy: { startTime: "asc" },
    });

    const dayCount = appointments.length;
    const dayUtilizationPercent = Number(((dayCount / cfg.maxCarsPerDay) * 100).toFixed(2));

    const open = buildDateTime(start, cfg.workingHoursStart);
    const close = buildDateTime(start, cfg.workingHoursEnd);
    const slots: Array<{ startTime: string; available: boolean; overlapLoad: number; hourlyLoad: number }> = [];

    const stepMinutes = 30;
    for (let cursor = new Date(open); cursor < close; cursor = new Date(cursor.getTime() + stepMinutes * 60000)) {
      const slotEnd = new Date(cursor.getTime() + query.durationMinutes * 60000);
      if (slotEnd > close) {
        break;
      }

      const hourStart = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate(), cursor.getHours(), 0, 0, 0);
      const hourEnd = new Date(hourStart);
      hourEnd.setHours(hourStart.getHours() + 1);

      const hourlyLoad = appointments.filter((a) => a.startTime >= hourStart && a.startTime < hourEnd).length;
      const overlapLoad = appointments.filter((a) => {
        const aptEnd = new Date(a.startTime.getTime() + a.expectedDuration * 60000);
        return overlaps(cursor, slotEnd, a.startTime, aptEnd);
      }).length;

      const available = dayCount < cfg.maxCarsPerDay && hourlyLoad < cfg.maxCarsPerHour && overlapLoad < cfg.serviceBays;

      slots.push({
        startTime: cursor.toISOString(),
        available,
        overlapLoad,
        hourlyLoad,
      });
    }

    res.json({
      date: query.date,
      config: cfg,
      dayCount,
      dayUtilizationPercent,
      slots,
    });
  })
);

appointmentsRouter.post(
  "/",
  requireAuth,
  requireGarageSetup,
  requireRoles("OWNER", "ADVISOR"),
  asyncHandler(async (req, res) => {
    const user = (req as AuthedRequest).user;
    if (!user?.garageId) {
      throw new AppError("Garage context missing", 400);
    }

    const body = createAppointmentSchema.parse(req.body);

    const vehicle = await prisma.vehicle.findUnique({ where: { id: body.vehicleId }, select: { id: true } });
    if (!vehicle) {
      throw new AppError("Vehicle not found", 404);
    }

    await assertCapacity({
      garageId: user.garageId,
      startTime: body.startTime,
      expectedDuration: body.expectedDuration,
    });

    const appointment = await prisma.appointment.create({
      data: {
        garageId: user.garageId,
        vehicleId: body.vehicleId,
        advisorId: user.id,
        serviceType: body.serviceType,
        startTime: body.startTime,
        expectedDuration: body.expectedDuration,
        notes: body.notes,
        status: "SCHEDULED",
      },
      include: {
        vehicle: {
          include: { customer: true },
        },
      },
    });

    res.status(201).json(appointment);
  })
);

appointmentsRouter.get(
  "/",
  requireAuth,
  requireGarageSetup,
  requireRoles("OWNER", "ADVISOR", "MECHANIC"),
  asyncHandler(async (req, res) => {
    const user = (req as AuthedRequest).user;
    if (!user?.garageId) {
      throw new AppError("Garage context missing", 400);
    }

    const date = typeof req.query.date === "string" ? req.query.date : undefined;
    const status = typeof req.query.status === "string" ? (req.query.status as AppointmentStatus) : undefined;

    let where: Prisma.AppointmentWhereInput = {
      garageId: user.garageId,
      ...(status ? { status } : {}),
    };

    if (date) {
      const bounds = dayBounds(date);
      where = {
        ...where,
        startTime: { gte: bounds.start, lt: bounds.end },
      };
    }

    const appointments = await prisma.appointment.findMany({
      where,
      include: {
        vehicle: {
          include: { customer: true },
        },
      },
      orderBy: { startTime: "asc" },
    });

    res.json(appointments);
  })
);

appointmentsRouter.post(
  "/:appointmentId/status",
  requireAuth,
  requireGarageSetup,
  requireRoles("OWNER", "ADVISOR"),
  asyncHandler(async (req, res) => {
    const user = (req as AuthedRequest).user;
    if (!user?.garageId) {
      throw new AppError("Garage context missing", 400);
    }

    const body = updateStatusSchema.parse(req.body);
    const appointmentId = String(req.params.appointmentId);

    const appointment = await prisma.appointment.findFirst({
      where: { id: appointmentId, garageId: user.garageId },
    });

    if (!appointment) {
      throw new AppError("Appointment not found", 404);
    }

    const updated = await prisma.appointment.update({
      where: { id: appointment.id },
      data: { status: body.status },
    });

    res.json(updated);
  })
);
