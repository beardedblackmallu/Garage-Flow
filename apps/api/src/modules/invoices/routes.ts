import { Router } from "express";
import { z } from "zod";
import { asyncHandler } from "../../lib/async-handler";
import { verifyAccessToken } from "../../lib/auth";
import { AppError } from "../../lib/errors";
import { prisma } from "../../lib/prisma";
import { requireAuth, requireGarageSetup, requireRoles } from "../../middleware/auth";
import { buildInvoicePdf } from "./pdf";

const invoiceSchema = z.object({
  paymentMode: z.string().min(2),
  paymentStatus: z.enum(["UNPAID", "PARTIALLY_PAID", "PAID"]),
  warrantyNotes: z.string().optional(),
  invoiceUrl: z.string().url().optional(),
});

export const invoicesRouter = Router();

invoicesRouter.get(
  "/:jobId/pdf",
  asyncHandler(async (req, res) => {
    const jobId = String(req.params.jobId);
    const trackingToken = typeof req.query.trackingToken === "string" ? req.query.trackingToken : undefined;

    const invoice = await prisma.invoice.findUnique({
      where: { jobId },
      include: {
        job: {
          include: {
            garage: true,
            vehicle: {
              include: { customer: true },
            },
            estimate: true,
          },
        },
      },
    });

    if (!invoice) {
      throw new AppError("Invoice not found", 404);
    }

    let authorized = false;

    if (trackingToken && trackingToken === invoice.job.trackingToken) {
      authorized = true;
    }

    const header = req.headers.authorization;
    if (!authorized && header?.startsWith("Bearer ")) {
      try {
        const token = header.slice("Bearer ".length);
        const payload = verifyAccessToken(token);
        authorized = payload.role === "PLATFORM_ADMIN" || payload.garageId === invoice.job.garageId;
      } catch {
        authorized = false;
      }
    }

    if (!authorized) {
      throw new AppError("Unauthorized for invoice PDF", 401);
    }

    const pdf = await buildInvoicePdf({
      invoiceNumber: invoice.id,
      garageName: invoice.job.garage.name,
      jobCode: invoice.job.jobCode,
      vehicle: `${invoice.job.vehicle.numberPlate} (${invoice.job.vehicle.make} ${invoice.job.vehicle.model})`,
      customerName: invoice.job.vehicle.customer.name,
      customerPhone: invoice.job.vehicle.customer.phone,
      paymentStatus: invoice.paymentStatus,
      paymentMode: invoice.paymentMode ?? "N/A",
      warrantyNotes: invoice.warrantyNotes,
      totalAmount: invoice.job.estimate?.total?.toString() ?? null,
      createdAt: invoice.createdAt,
    });

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `inline; filename=invoice-${invoice.job.jobCode}.pdf`);
    res.send(pdf);
  })
);

invoicesRouter.post(
  "/:jobId",
  requireAuth,
  requireGarageSetup,
  requireRoles("ADVISOR", "OWNER"),
  asyncHandler(async (req, res) => {
    const body = invoiceSchema.parse(req.body);
    const jobId = String(req.params.jobId);

    const job = await prisma.jobCard.findUnique({ where: { id: jobId } });
    if (!job) {
      throw new AppError("Job not found", 404);
    }

    const resolvedInvoiceUrl = body.invoiceUrl ?? `${process.env.APP_BASE_URL}/api/invoices/${job.id}/pdf?trackingToken=${job.trackingToken}`;

    const invoice = await prisma.invoice.upsert({
      where: { jobId: job.id },
      update: {
        paymentMode: body.paymentMode,
        paymentStatus: body.paymentStatus,
        warrantyNotes: body.warrantyNotes,
        invoiceUrl: resolvedInvoiceUrl,
      },
      create: {
        jobId: job.id,
        paymentMode: body.paymentMode,
        paymentStatus: body.paymentStatus,
        warrantyNotes: body.warrantyNotes,
        invoiceUrl: resolvedInvoiceUrl,
      },
    });

    await prisma.jobCard.update({
      where: { id: job.id },
      data: { status: "READY_FOR_PICKUP" },
    });

    res.status(201).json(invoice);
  })
);
