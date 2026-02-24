export type UserRole = "OWNER" | "ADVISOR" | "MECHANIC" | "PLATFORM_ADMIN";

export type JobStatus =
  | "CHECKED_IN"
  | "AWAITING_APPROVAL"
  | "IN_REPAIR"
  | "QC"
  | "READY_FOR_PICKUP"
  | "DELIVERED";

export interface JwtUser {
  id: string;
  garageId: string | null;
  role: UserRole;
  phone: string;
}
