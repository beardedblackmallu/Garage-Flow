import { comparePassword, hashPassword } from "../../lib/auth";
import { Router } from "express";
import { z } from "zod";
import { asyncHandler } from "../../lib/async-handler";
import { AppError } from "../../lib/errors";
import { prisma } from "../../lib/prisma";

const requestOtpSchema = z.object({
  phone: z.string().min(8),
});

const verifyOtpSchema = z.object({
  phone: z.string().min(8),
  otp: z.string().length(6),
});

function issueCustomerToken(phone: string) {
  return Buffer.from(`customer:${phone}:${Date.now()}`).toString("base64");
}

function getPhoneFromToken(authHeader?: string) {
  if (!authHeader?.startsWith("Bearer ")) {
    throw new AppError("Unauthorized customer session", 401);
  }

  const raw = Buffer.from(authHeader.slice("Bearer ".length), "base64").toString("utf-8");
  const [prefix, phone] = raw.split(":");
  if (prefix !== "customer" || !phone) {
    throw new AppError("Invalid customer session", 401);
  }

  return phone;
}

export const customerAccountRouter = Router();

customerAccountRouter.post(
  "/request-otp",
  asyncHandler(async (req, res) => {
    const body = requestOtpSchema.parse(req.body);

    const customer = await prisma.customer.findUnique({ where: { phone: body.phone } });
    if (!customer) {
      throw new AppError("Customer not found", 404);
    }

    const account = await prisma.customerAccount.upsert({
      where: { customerId: customer.id },
      update: { phone: body.phone },
      create: {
        customerId: customer.id,
        phone: body.phone,
      },
    });

    const otpPlain = "123456";
    const otpHash = await hashPassword(otpPlain);

    await prisma.customerOtpCode.create({
      data: {
        accountId: account.id,
        otpHash,
        purpose: "LOGIN",
        status: "PENDING",
        expiresAt: new Date(Date.now() + 10 * 60 * 1000),
      },
    });

    res.json({
      message: "OTP generated",
      devOtp: otpPlain,
    });
  })
);

customerAccountRouter.post(
  "/verify-otp",
  asyncHandler(async (req, res) => {
    const body = verifyOtpSchema.parse(req.body);

    const customer = await prisma.customer.findUnique({ where: { phone: body.phone } });
    if (!customer) {
      throw new AppError("Customer not found", 404);
    }

    const account = await prisma.customerAccount.findUnique({
      where: { customerId: customer.id },
      include: {
        otpCodes: {
          where: { status: "PENDING" },
          orderBy: { createdAt: "desc" },
          take: 1,
        },
      },
    });

    const otp = account?.otpCodes[0];
    if (!account || !otp) {
      throw new AppError("OTP not found", 400);
    }

    if (otp.expiresAt < new Date()) {
      await prisma.customerOtpCode.update({ where: { id: otp.id }, data: { status: "EXPIRED" } });
      throw new AppError("OTP expired", 400);
    }

    const ok = await comparePassword(body.otp, otp.otpHash);
    if (!ok) {
      await prisma.customerOtpCode.update({ where: { id: otp.id }, data: { status: "FAILED" } });
      throw new AppError("Invalid OTP", 401);
    }

    await prisma.$transaction([
      prisma.customerOtpCode.update({
        where: { id: otp.id },
        data: { status: "VERIFIED", verifiedAt: new Date() },
      }),
      prisma.customerAccount.update({
        where: { id: account.id },
        data: { lastLoginAt: new Date() },
      }),
    ]);

    const token = issueCustomerToken(body.phone);
    res.json({ token });
  })
);

customerAccountRouter.get(
  "/dashboard",
  asyncHandler(async (req, res) => {
    const phone = getPhoneFromToken(req.headers.authorization);

    const customer = await prisma.customer.findUnique({
      where: { phone },
      include: {
        vehicles: {
          include: {
            jobCards: {
              include: {
                estimate: true,
                invoice: true,
              },
              orderBy: { createdAt: "desc" },
            },
            reminders: {
              where: { status: { in: ["UPCOMING", "OVERDUE"] } },
              include: { rule: true },
              orderBy: { dueDate: "asc" },
              take: 5,
            },
            healthSnapshots: {
              orderBy: { calculatedAt: "desc" },
              take: 1,
            },
          },
          orderBy: { updatedAt: "desc" },
        },
        customerPackages: {
          where: { status: "ACTIVE" },
          include: { package: true, vehicle: true },
          orderBy: { createdAt: "desc" },
        },
      },
    });

    if (!customer) {
      throw new AppError("Customer not found", 404);
    }

    const vehicles = customer.vehicles.map((v) => {
      const totalSpent = v.jobCards.reduce((sum, j) => sum + Number(j.estimate?.total ?? 0), 0);
      const healthScore = v.healthSnapshots[0]?.healthScore ?? 75;

      return {
        id: v.id,
        numberPlate: v.numberPlate,
        make: v.make,
        model: v.model,
        totalSpent: Number(totalSpent.toFixed(2)),
        healthScore,
        upcomingServices: v.reminders.map((r) => ({
          id: r.id,
          dueDate: r.dueDate,
          status: r.status,
          serviceType: r.rule.serviceType,
          estimatedCostLow: r.rule.estimatedCostLow,
          estimatedCostHigh: r.rule.estimatedCostHigh,
        })),
        serviceTimeline: v.jobCards.map((j) => ({
          jobId: j.id,
          jobCode: j.jobCode,
          status: j.status,
          date: j.checkinTime,
          amount: j.estimate?.total ?? null,
        })),
      };
    });

    res.json({
      customer: {
        id: customer.id,
        name: customer.name,
        phone: customer.phone,
      },
      vehicles,
      activePackages: customer.customerPackages,
    });
  })
);
