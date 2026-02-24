# Data Model Notes

## Core Entities
- Garage: profile, trial/subscription, setup completion.
- User: role-based identity with optional garage association.
- Customer + Vehicle: normalized for repeat service tracking.
- JobCard: lifecycle root aggregate with status and audit logs.
- Estimate: one-to-one with job card and customer approval state.
- Invoice: one-to-one with job card and payment details.
- Photo: stage-tagged image references.
- JobStatusLog: immutable transition audit.

## Indexing Strategy
- `JobCard(garageId, status)` for dashboard filtering.
- `Photo(jobId, stage)` for stage galleries.
- `JobStatusLog(jobId, createdAt)` for timeline rendering.
- Unique keys: phone, numberPlate, trackingToken, garageCode, jobCode.

## Status Machine
- `CHECKED_IN -> AWAITING_APPROVAL -> IN_REPAIR -> QC -> READY_FOR_PICKUP -> DELIVERED`.

## Invariants
- Job cannot skip state machine transitions.
- Estimate and invoice are each single record per job.
- Tracking page access only by opaque tracking token.
