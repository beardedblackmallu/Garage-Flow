import { Router } from "express";
import { z } from "zod";
import { asyncHandler } from "../../lib/async-handler";
import { hashPassword } from "../../lib/auth";
import { AppError } from "../../lib/errors";
import { prisma } from "../../lib/prisma";
import { AuthedRequest, requireAuth, requireRoles } from "../../middleware/auth";

const userSchema = z.object({
  name: z.string().min(2),
  phone: z.string().min(8),
  email: z.string().email().optional(),
  role: z.enum(["ADVISOR", "MECHANIC"]),
  password: z.string().min(6),
});

export const usersRouter = Router();

usersRouter.post(
  "/",
  requireAuth,
  requireRoles("OWNER"),
  asyncHandler(async (req, res) => {
    const body = userSchema.parse(req.body);
    const user = (req as AuthedRequest).user;
    if (!user?.garageId) {
      throw new AppError("Garage not found for user", 400);
    }

    const created = await prisma.user.create({
      data: {
        name: body.name,
        phone: body.phone,
        email: body.email,
        role: body.role,
        garageId: user.garageId,
        passwordHash: await hashPassword(body.password),
      },
    });

    res.status(201).json(created);
  })
);

usersRouter.get(
  "/",
  requireAuth,
  requireRoles("OWNER", "ADVISOR"),
  asyncHandler(async (req, res) => {
    const user = (req as AuthedRequest).user;
    const users = await prisma.user.findMany({
      where: { garageId: user?.garageId ?? undefined },
      select: {
        id: true,
        name: true,
        phone: true,
        email: true,
        role: true,
        isActive: true,
      },
    });

    res.json(users);
  })
);
