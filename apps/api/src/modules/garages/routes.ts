import { Router } from "express";
import { z } from "zod";
import { asyncHandler } from "../../lib/async-handler";
import { AppError } from "../../lib/errors";
import { hashPassword } from "../../lib/auth";
import { prisma } from "../../lib/prisma";
import { generateGarageCode } from "../../lib/id";
import { sendMessageWithFallback } from "../messaging/service";
import { AuthedRequest, requireAuth, requireRoles } from "../../middleware/auth";

const registerGarageSchema = z.object({
  name: z.string().min(2),
  ownerName: z.string().min(2),
  phone: z.string().min(8),
  email: z.string().email(),
  address: z.string().min(5),
  serviceBays: z.number().int().positive(),
  brandsServiced: z.array(z.string().min(1)).min(1),
  averageCarsPerDay: z.number().int().positive(),
  adminPassword: z.string().min(6),
});

const setupSchema = z.object({
  standardServices: z.array(z.object({ name: z.string(), basePrice: z.number().positive() })).min(1),
  labourTemplates: z.array(z.object({ title: z.string(), hourlyRate: z.number().positive() })).min(1),
  logoUrl: z.string().url().optional(),
});

export const garagesRouter = Router();

garagesRouter.post(
  "/register",
  asyncHandler(async (req, res) => {
    const body = registerGarageSchema.parse(req.body);

    const garage = await prisma.garage.create({
      data: {
        garageCode: generateGarageCode(),
        name: body.name,
        ownerName: body.ownerName,
        phone: body.phone,
        email: body.email,
        address: body.address,
        serviceBays: body.serviceBays,
        brandsServiced: body.brandsServiced,
        averageCarsPerDay: body.averageCarsPerDay,
        trialEndsAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      },
    });

    const admin = await prisma.user.create({
      data: {
        name: body.ownerName,
        phone: body.phone,
        email: body.email,
        role: "OWNER",
        garageId: garage.id,
        passwordHash: await hashPassword(body.adminPassword),
      },
    });

    const loginUrl = `${process.env.APP_BASE_URL}/login`;
    const credentialMessage = [
      `GarageOS access created for ${garage.name}.`,
      `Garage code: ${garage.garageCode}`,
      `Login phone: ${body.phone}`,
      "Password: the one set during registration.",
      `Login URL: ${loginUrl}`,
    ].join("\n");

    let credentialDispatch = {
      attempted: false,
      sent: false,
      channels: [] as string[],
    };

    try {
      const attempts = await sendMessageWithFallback({
        recipient: body.phone,
        message: credentialMessage,
      });

      credentialDispatch = {
        attempted: true,
        sent: attempts.some((a) => a.status === "SENT"),
        channels: attempts.map((a) => `${a.channel}:${a.status}`),
      };
    } catch {
      credentialDispatch = {
        attempted: true,
        sent: false,
        channels: ["DISPATCH_ERROR"],
      };
    }

    res.status(201).json({
      garageId: garage.id,
      garageCode: garage.garageCode,
      adminUserId: admin.id,
      trialEndsAt: garage.trialEndsAt,
      credentialDispatch,
    });
  })
);

garagesRouter.post(
  "/setup",
  requireAuth,
  requireRoles("OWNER"),
  asyncHandler(async (req, res) => {
    const user = (req as AuthedRequest).user;
    if (!user?.garageId) {
      throw new AppError("Owner is not linked to a garage", 400);
    }

    const body = setupSchema.parse(req.body);

    await prisma.$transaction([
      prisma.standardService.createMany({
        data: body.standardServices.map((s) => ({
          garageId: user.garageId!,
          name: s.name,
          basePrice: s.basePrice,
        })),
      }),
      prisma.labourTemplate.createMany({
        data: body.labourTemplates.map((l) => ({
          garageId: user.garageId!,
          title: l.title,
          hourlyRate: l.hourlyRate,
        })),
      }),
      prisma.garage.update({
        where: { id: user.garageId },
        data: { setupCompleted: true, logoUrl: body.logoUrl },
      }),
    ]);

    res.json({ message: "Setup completed" });
  })
);
