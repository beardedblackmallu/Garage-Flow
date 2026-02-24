import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../lib/prisma";
import { asyncHandler } from "../../lib/async-handler";
import { AppError } from "../../lib/errors";
import { comparePassword, signAccessToken } from "../../lib/auth";

const loginSchema = z.object({
  phone: z.string().min(8),
  password: z.string().min(6),
});

export const authRouter = Router();

authRouter.post(
  "/login",
  asyncHandler(async (req, res) => {
    const body = loginSchema.parse(req.body);

    const user = await prisma.user.findUnique({ where: { phone: body.phone } });
    if (!user || !(await comparePassword(body.password, user.passwordHash))) {
      throw new AppError("Invalid credentials", 401);
    }

    const token = signAccessToken({
      id: user.id,
      role: user.role,
      garageId: user.garageId,
      phone: user.phone,
    });

    res.json({
      token,
      user: {
        id: user.id,
        name: user.name,
        role: user.role,
        garageId: user.garageId,
      },
    });
  })
);
