import { Router } from "express";
import { z } from "zod";
import { asyncHandler } from "../../lib/async-handler";
import { AppError } from "../../lib/errors";
import { prisma } from "../../lib/prisma";
import { requireAuth, requireRoles } from "../../middleware/auth";

const invoiceSchema = z.object({
  paymentMode: z.string().min(2),
  paymentStatus: z.enum(["UNPAID", "PARTIALLY_PAID", "PAID"]),
  warrantyNotes: z.string().optional(),
  invoiceUrl: z.string().url().optional(),
});

export const invoicesRouter = Router();

invoicesRouter.post(
  "/:jobId",
  requireAuth,
  requireRoles("ADVISOR", "OWNER"),
  asyncHandler(async (req, res) => {
    const body = invoiceSchema.parse(req.body);

    const job = await prisma.jobCard.findUnique({ where: { id: req.params.jobId } });
    if (!job) {
      throw new AppError("Job not found", 404);
    }

    const invoice = await prisma.invoice.upsert({
      where: { jobId: job.id },
      update: body,
      create: {
        jobId: job.id,
        ...body,
      },
    });

    await prisma.jobCard.update({
      where: { id: job.id },
      data: { status: "READY_FOR_PICKUP" },
    });

    res.status(201).json(invoice);
  })
);
