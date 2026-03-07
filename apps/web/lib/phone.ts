export const IN_PHONE_PATTERN = "^[0-9]{10}$";

export function normalizeIndianPhoneInput(value: string) {
  return value.replace(/\D/g, "").slice(0, 10);
}
