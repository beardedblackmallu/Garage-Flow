import { Router } from "express";
import { z } from "zod";
import { asyncHandler } from "../../lib/async-handler";
import { AppError } from "../../lib/errors";
import { prisma } from "../../lib/prisma";
import { AuthedRequest, requireAuth, requireGarageSetup, requireRoles } from "../../middleware/auth";

const createEstimateSchema = z.object({
  diagnosisNotes: z.string().min(3),
  partsRequired: z.array(z.string().min(1)).min(1),
  labourHours: z.number().positive(),
  partsTotal: z.number().nonnegative(),
  labourTotal: z.number().nonnegative(),
  tax: z.number().nonnegative(),
});

const estimateActionSchema = z.object({
  action: z.enum(["APPROVED", "REJECTED", "NEEDS_CLARIFICATION"]),
  clarificationNote: z.string().optional(),
});

export const estimatesRouter = Router();

estimatesRouter.post(
  "/:jobId",
  requireAuth,
  requireGarageSetup,
  requireRoles("ADVISOR", "OWNER"),
  asyncHandler(async (req, res) => {
    const body = createEstimateSchema.parse(req.body);
    const user = (req as AuthedRequest).user;

    const job = await prisma.jobCard.findUnique({ where: { id: String(req.params.jobId) } });
    if (!job || job.garageId !== user?.garageId) {
      throw new AppError("Job not found", 404);
    }

    const total = body.partsTotal + body.labourTotal + body.tax;

    const estimate = await prisma.estimate.upsert({
      where: { jobId: job.id },
      update: {
        diagnosisNotes: body.diagnosisNotes,
        partsRequired: body.partsRequired,
        labourHours: body.labourHours,
        partsTotal: body.partsTotal,
        labourTotal: body.labourTotal,
        tax: body.tax,
        total,
        approvalStatus: "PENDING",
        customerActionAt: null,
      },
      create: {
        jobId: job.id,
        diagnosisNotes: body.diagnosisNotes,
        partsRequired: body.partsRequired,
        labourHours: body.labourHours,
        partsTotal: body.partsTotal,
        labourTotal: body.labourTotal,
        tax: body.tax,
        total,
        approvalStatus: "PENDING",
      },
    });

    await prisma.jobCard.update({
      where: { id: job.id },
      data: { status: "AWAITING_APPROVAL" },
    });

    await prisma.jobStatusLog.create({
      data: {
        jobId: job.id,
        fromStatus: job.status,
        toStatus: "AWAITING_APPROVAL",
        changedById: user!.id,
        note: "Estimate sent for customer approval",
      },
    });

    res.status(201).json(estimate);
  })
);

estimatesRouter.post(
  "/:jobId/action",
  asyncHandler(async (req, res) => {
    const body = estimateActionSchema.parse(req.body);

    const estimate = await prisma.estimate.findUnique({
      where: { jobId: String(req.params.jobId) },
      include: { job: true },
    });

    if (!estimate) {
      throw new AppError("Estimate not found", 404);
    }

    const updated = await prisma.estimate.update({
      where: { id: estimate.id },
      data: {
        approvalStatus: body.action,
        customerActionAt: new Date(),
        clarificationNote: body.clarificationNote,
      },
    });

    if (body.action === "APPROVED") {
      await prisma.jobCard.update({
        where: { id: estimate.jobId },
        data: { status: "IN_REPAIR" },
      });
    }

    res.json(updated);
  })
);
