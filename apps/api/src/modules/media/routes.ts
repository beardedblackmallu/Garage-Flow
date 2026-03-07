import crypto from "node:crypto";
import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { Router } from "express";
import { z } from "zod";
import { env } from "../../config/env";
import { asyncHandler } from "../../lib/async-handler";
import { AppError } from "../../lib/errors";
import { prisma } from "../../lib/prisma";
import { AuthedRequest, requireAuth, requireGarageSetup, requireRoles } from "../../middleware/auth";

const createUploadIntentSchema = z.object({
  jobId: z.string().min(4).optional(),
  fileName: z.string().min(3),
  contentType: z.string().min(3),
  stage: z.enum(["CHECKIN", "REPAIR", "QC"]),
});

function sanitizeFileName(fileName: string) {
  return fileName.replace(/[^a-zA-Z0-9._-]/g, "-");
}

function buildMockSignedUpload(key: string, contentType: string, apiBaseUrl: string) {
  const expiresAt = Date.now() + 15 * 60 * 1000;
  const token = crypto
    .createHmac("sha256", env.JWT_SECRET)
    .update(`${key}:${contentType}:${expiresAt}`)
    .digest("hex");

  return {
    storageProvider: "MOCK",
    method: "PUT",
    uploadUrl: `${apiBaseUrl}/api/media/mock-upload/${encodeURIComponent(key)}?expires=${expiresAt}&contentType=${encodeURIComponent(contentType)}&token=${token}`,
    fileUrl: `${env.APP_BASE_URL}/uploads/${key}`,
    expiresAt,
    headers: {
      "Content-Type": contentType,
    },
  };
}

async function buildS3PresignedUpload(key: string, contentType: string) {
  if (!env.AWS_REGION || !env.AWS_S3_BUCKET || !env.AWS_ACCESS_KEY_ID || !env.AWS_SECRET_ACCESS_KEY) {
    return null;
  }

  const s3 = new S3Client({
    region: env.AWS_REGION,
    credentials: {
      accessKeyId: env.AWS_ACCESS_KEY_ID,
      secretAccessKey: env.AWS_SECRET_ACCESS_KEY,
    },
  });

  const command = new PutObjectCommand({
    Bucket: env.AWS_S3_BUCKET,
    Key: key,
    ContentType: contentType,
  });

  const uploadUrl = await getSignedUrl(s3, command, { expiresIn: 60 * 15 });
  return {
    storageProvider: "AWS_S3",
    method: "PUT",
    uploadUrl,
    fileUrl: `https://${env.AWS_S3_BUCKET}.s3.${env.AWS_REGION}.amazonaws.com/${key}`,
    expiresAt: Date.now() + 15 * 60 * 1000,
    headers: {
      "Content-Type": contentType,
    },
  };
}

export const mediaRouter = Router();

mediaRouter.post(
  "/photos/upload-intent",
  requireAuth,
  requireGarageSetup,
  requireRoles("OWNER", "ADVISOR", "MECHANIC"),
  asyncHandler(async (req, res) => {
    const body = createUploadIntentSchema.parse(req.body);
    const user = (req as AuthedRequest).user;

    if (!user?.garageId) {
      throw new AppError("Garage context missing", 400);
    }

    let pathPrefix = `${user.garageId}/precheckin`;

    if (body.jobId) {
      const job = await prisma.jobCard.findUnique({ where: { id: body.jobId } });
      if (!job) {
        throw new AppError("Job not found", 404);
      }

      if (job.garageId !== user.garageId) {
        throw new AppError("Forbidden for this garage", 403);
      }

      pathPrefix = `${job.garageId}/${job.id}`;
    }

    const key = `${pathPrefix}/${Date.now()}-${sanitizeFileName(body.fileName)}`;
    const s3Upload = await buildS3PresignedUpload(key, body.contentType);
    const apiBaseUrl = `${req.protocol}://${req.get("host")}`;
    const uploadIntent = s3Upload ?? buildMockSignedUpload(key, body.contentType, apiBaseUrl);

    res.json({
      ...uploadIntent,
      stage: body.stage,
    });
  })
);

mediaRouter.put(
  "/mock-upload/:key",
  asyncHandler(async (req, res) => {
    const key = String(req.params.key);
    const expires = Number(req.query.expires);
    const contentType = String(req.query.contentType ?? "");
    const token = String(req.query.token ?? "");

    if (!key || !expires || !contentType || !token) {
      throw new AppError("Invalid upload token", 400);
    }

    if (Date.now() > expires) {
      throw new AppError("Upload token expired", 400);
    }

    const expected = crypto
      .createHmac("sha256", env.JWT_SECRET)
      .update(`${key}:${contentType}:${expires}`)
      .digest("hex");

    if (token !== expected) {
      throw new AppError("Invalid upload signature", 403);
    }

    res.status(204).send();
  })
);
