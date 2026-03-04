import { PackagePurchaseStatus } from "@prisma/client";
import { Router } from "express";
import { z } from "zod";
import { asyncHandler } from "../../lib/async-handler";
import { AppError } from "../../lib/errors";
import { prisma } from "../../lib/prisma";
import { createPackagePaymentIntent } from "../payments/service";
import { AuthedRequest, requireAuth, requireGarageSetup, requireRoles } from "../../middleware/auth";

const packageSchema = z.object({
  name: z.string().min(2),
  includedServices: z.array(z.string().min(1)).min(1),
  validityMonths: z.number().int().positive().optional(),
  validityKm: z.number().int().positive().optional(),
  price: z.number().positive(),
  maxVisits: z.number().int().positive(),
  isActive: z.boolean().optional(),
});

const purchaseSchema = z.object({
  customerPhone: z.string().min(8),
  packageId: z.string().min(4),
  vehicleId: z.string().min(4).optional(),
});

const consumeSchema = z.object({
  customerPackageId: z.string().min(4),
  jobId: z.string().optional(),
  note: z.string().optional(),
});

const updatePurchaseStatusSchema = z.object({
  status: z.nativeEnum(PackagePurchaseStatus),
});

export const packagesRouter = Router();

packagesRouter.use(requireAuth, requireGarageSetup, requireRoles("OWNER", "ADVISOR"));

packagesRouter.post(
  "/",
  asyncHandler(async (req, res) => {
    const user = (req as AuthedRequest).user;
    const garageId = user?.garageId;
    if (!garageId) throw new AppError("Garage context missing", 400);

    const body = packageSchema.parse(req.body);

    if (!body.validityMonths && !body.validityKm) {
      throw new AppError("Provide validityMonths or validityKm", 400);
    }

    const created = await prisma.servicePackage.create({
      data: {
        garageId,
        name: body.name,
        includedServices: body.includedServices,
        validityMonths: body.validityMonths,
        validityKm: body.validityKm,
        price: body.price,
        maxVisits: body.maxVisits,
        isActive: body.isActive ?? true,
      },
    });

    res.status(201).json(created);
  })
);

packagesRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const user = (req as AuthedRequest).user;
    const garageId = user?.garageId;
    if (!garageId) throw new AppError("Garage context missing", 400);

    const packages = await prisma.servicePackage.findMany({
      where: { garageId },
      orderBy: { createdAt: "desc" },
    });

    res.json(packages);
  })
);

packagesRouter.post(
  "/purchase",
  asyncHandler(async (req, res) => {
    const user = (req as AuthedRequest).user;
    const garageId = user?.garageId;
    if (!garageId) throw new AppError("Garage context missing", 400);

    const body = purchaseSchema.parse(req.body);

    const [customer, pkg] = await Promise.all([
      prisma.customer.findUnique({ where: { phone: body.customerPhone } }),
      prisma.servicePackage.findFirst({ where: { id: body.packageId, garageId, isActive: true } }),
    ]);

    if (!customer) throw new AppError("Customer not found", 404);
    if (!pkg) throw new AppError("Package not found", 404);

    const expiryDate = new Date();
    expiryDate.setMonth(expiryDate.getMonth() + (pkg.validityMonths ?? 12));

    const paymentIntent = await createPackagePaymentIntent({
      customerPhone: body.customerPhone,
      packageId: pkg.id,
      amount: Number(pkg.price),
    });

    const purchase = await prisma.customerPackage.create({
      data: {
        customerId: customer.id,
        packageId: pkg.id,
        vehicleId: body.vehicleId,
        expiryDate,
        visitsRemaining: pkg.maxVisits,
        status: "ACTIVE",
      },
      include: {
        package: true,
        vehicle: true,
      },
    });

    res.status(201).json({ ...purchase, paymentIntent });
  })
);

packagesRouter.post(
  "/consume",
  asyncHandler(async (req, res) => {
    const body = consumeSchema.parse(req.body);

    const cp = await prisma.customerPackage.findUnique({
      where: { id: body.customerPackageId },
      include: { package: true },
    });

    if (!cp) throw new AppError("Customer package not found", 404);
    if (cp.status !== "ACTIVE") throw new AppError("Package is not active", 400);
    if (cp.visitsRemaining <= 0) throw new AppError("No visits remaining", 400);

    const nextVisits = cp.visitsRemaining - 1;

    const [updated] = await prisma.$transaction([
      prisma.customerPackage.update({
        where: { id: cp.id },
        data: {
          visitsRemaining: nextVisits,
          status: nextVisits === 0 ? "EXPIRED" : cp.status,
        },
      }),
      prisma.customerPackageUsage.create({
        data: {
          customerPackageId: cp.id,
          jobId: body.jobId,
          note: body.note,
        },
      }),
    ]);

    res.json(updated);
  })
);

packagesRouter.post(
  "/purchase/:customerPackageId/status",
  asyncHandler(async (req, res) => {
    const customerPackageId = String(req.params.customerPackageId);
    const body = updatePurchaseStatusSchema.parse(req.body);

    const updated = await prisma.customerPackage.update({
      where: { id: customerPackageId },
      data: { status: body.status },
    });

    res.json(updated);
  })
);
