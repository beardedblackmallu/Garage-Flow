import crypto from "node:crypto";

export function generateGarageCode() {
  return `GAR-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
}

export function generateJobCode() {
  return `JOB-${Date.now().toString().slice(-8)}`;
}

export function generateTrackingToken() {
  return crypto.randomUUID();
}
