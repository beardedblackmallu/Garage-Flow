import dotenv from "dotenv";
import { z } from "zod";

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.string().default("4000"),
  DATABASE_URL: z.string().min(1),
  JWT_SECRET: z.string().min(16),
  APP_BASE_URL: z.string().url().default("http://localhost:3000"),
  AWS_REGION: z.string().optional(),
  AWS_S3_BUCKET: z.string().optional(),
  AWS_ACCESS_KEY_ID: z.string().optional(),
  AWS_SECRET_ACCESS_KEY: z.string().optional(),
  WHATSAPP_PROVIDER_URL: z.string().url().optional(),
  SMS_PROVIDER_URL: z.string().url().optional(),
  PUSH_PROVIDER_URL: z.string().url().optional(),
  OTP_PROVIDER_URL: z.string().url().optional(),
  PAYMENT_PROVIDER_URL: z.string().url().optional(),
  PROVIDER_API_KEY: z.string().optional(),
  REMINDER_CRON_ENABLED: z.string().optional(),
});

export const env = envSchema.parse(process.env);
