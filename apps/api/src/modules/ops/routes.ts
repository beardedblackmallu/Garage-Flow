import { Router } from "express";
import { asyncHandler } from "../../lib/async-handler";
import { env } from "../../config/env";

export const opsRouter = Router();

opsRouter.get(
  "/readiness",
  asyncHandler(async (_req, res) => {
    const readiness = {
      messaging: {
        whatsappConfigured: Boolean(env.WHATSAPP_PROVIDER_URL),
        smsConfigured: Boolean(env.SMS_PROVIDER_URL),
      },
      media: {
        s3Configured:
          Boolean(env.AWS_REGION) &&
          Boolean(env.AWS_S3_BUCKET) &&
          Boolean(env.AWS_ACCESS_KEY_ID) &&
          Boolean(env.AWS_SECRET_ACCESS_KEY),
      },
      backup: {
        scriptAvailable: true,
      },
    };

    const isReady =
      readiness.messaging.whatsappConfigured &&
      readiness.messaging.smsConfigured &&
      readiness.media.s3Configured;

    res.json({
      readyForPilot: isReady,
      readiness,
      note: isReady
        ? "Core external integrations are configured."
        : "Configure provider/S3 environment variables for pilot readiness.",
    });
  })
);
