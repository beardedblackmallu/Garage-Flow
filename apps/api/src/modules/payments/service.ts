import { env } from "../../config/env";

export async function createPackagePaymentIntent(input: {
  customerPhone: string;
  packageId: string;
  amount: number;
}) {
  if (env.PAYMENT_PROVIDER_URL) {
    // Placeholder for future real gateway call; keep structure stable.
    return {
      provider: "EXTERNAL_GATEWAY",
      paymentIntentId: `pay_${Date.now()}`,
      amount: input.amount,
      status: "PENDING",
    };
  }

  return {
    provider: "MOCK",
    paymentIntentId: `mock_pay_${Date.now()}`,
    amount: input.amount,
    status: "PENDING",
  };
}
