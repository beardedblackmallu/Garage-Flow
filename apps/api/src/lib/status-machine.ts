import { JobStatus } from "@prisma/client";

const transitions: Record<JobStatus, JobStatus[]> = {
  APPOINTMENT_SCHEDULED: ["VEHICLE_ARRIVED", "CHECKED_IN"],
  VEHICLE_ARRIVED: ["CHECKED_IN"],
  CHECKED_IN: ["AWAITING_APPROVAL"],
  AWAITING_APPROVAL: ["IN_REPAIR"],
  IN_REPAIR: ["QC"],
  QC: ["READY_FOR_PICKUP"],
  READY_FOR_PICKUP: ["DELIVERED"],
  DELIVERED: [],
};

export function canTransition(from: JobStatus, to: JobStatus) {
  return transitions[from].includes(to);
}
