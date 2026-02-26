import { MessageChannel, MessageDeliveryStatus } from "@prisma/client";
import { env } from "../../config/env";
import { prisma } from "../../lib/prisma";

interface SendTrackingLinkInput {
  jobId: string;
  recipient: string;
  trackingLink: string;
}

interface SendMessageInput {
  recipient: string;
  message: string;
}

interface DeliveryAttempt {
  channel: MessageChannel;
  status: MessageDeliveryStatus;
  providerMessageId?: string;
  errorMessage?: string;
}

async function callProvider(
  channel: MessageChannel,
  providerUrl: string,
  payload: Record<string, string>
): Promise<DeliveryAttempt> {
  try {
    const response = await fetch(providerUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(env.PROVIDER_API_KEY ? { Authorization: `Bearer ${env.PROVIDER_API_KEY}` } : {}),
      },
      body: JSON.stringify({ ...payload, channel }),
    });

    if (!response.ok) {
      const body = await response.text();
      return {
        channel,
        status: "FAILED",
        errorMessage: `Provider error ${response.status}: ${body.slice(0, 200)}`,
      };
    }

    const data = (await response.json().catch(() => ({}))) as { messageId?: string };
    return {
      channel,
      status: "SENT",
      providerMessageId: data.messageId ?? `${channel.toLowerCase()}-${Date.now()}`,
    };
  } catch (error) {
    return {
      channel,
      status: "FAILED",
      errorMessage: error instanceof Error ? error.message : "Provider call failed",
    };
  }
}

async function mockProviderSend(channel: MessageChannel, recipient: string): Promise<DeliveryAttempt> {
  const failSignal = recipient.includes("9999");
  if (channel === "WHATSAPP" && failSignal) {
    return {
      channel,
      status: "FAILED",
      errorMessage: "Simulated WhatsApp provider failure",
    };
  }

  return {
    channel,
    status: "SENT",
    providerMessageId: `${channel.toLowerCase()}-${Date.now()}`,
  };
}

async function sendViaChannel(
  channel: MessageChannel,
  recipient: string,
  payload: Record<string, string>
): Promise<DeliveryAttempt> {
  if (channel === "WHATSAPP" && env.WHATSAPP_PROVIDER_URL) {
    return callProvider(channel, env.WHATSAPP_PROVIDER_URL, payload);
  }

  if (channel === "SMS" && env.SMS_PROVIDER_URL) {
    return callProvider(channel, env.SMS_PROVIDER_URL, payload);
  }

  return mockProviderSend(channel, recipient);
}

export async function sendTrackingLinkWithFallback(input: SendTrackingLinkInput) {
  const attempts: DeliveryAttempt[] = [];

  const whatsapp = await sendViaChannel("WHATSAPP", input.recipient, {
    recipient: input.recipient,
    trackingLink: input.trackingLink,
  });
  attempts.push(whatsapp);

  if (whatsapp.status !== "SENT") {
    const sms = await sendViaChannel("SMS", input.recipient, {
      recipient: input.recipient,
      trackingLink: input.trackingLink,
    });
    attempts.push(sms);
  }

  await prisma.messageDeliveryLog.createMany({
    data: attempts.map((attempt) => ({
      jobId: input.jobId,
      channel: attempt.channel,
      status: attempt.status,
      recipient: input.recipient,
      trackingLink: input.trackingLink,
      providerMessageId: attempt.providerMessageId,
      errorMessage: attempt.errorMessage,
    })),
  });

  return attempts;
}

export async function sendMessageWithFallback(input: SendMessageInput) {
  const attempts: DeliveryAttempt[] = [];

  const whatsapp = await sendViaChannel("WHATSAPP", input.recipient, {
    recipient: input.recipient,
    message: input.message,
  });
  attempts.push(whatsapp);

  if (whatsapp.status !== "SENT") {
    const sms = await sendViaChannel("SMS", input.recipient, {
      recipient: input.recipient,
      message: input.message,
    });
    attempts.push(sms);
  }

  return attempts;
}
