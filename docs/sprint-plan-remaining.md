# GarageOS Remaining Work Sprint Plan

## Sprint 1 (Current): Repair Operations Completion
Goal: close the biggest workflow gaps after estimate and before delivery.

Scope:
- Mechanic timer workflow (start/pause/complete) with persisted time logs.
- QC checklist module with required checks and notes.
- Frontend UI for mechanic timer and QC checklist.

Acceptance criteria:
- Mechanics can only timer-log assigned jobs.
- Timer sessions persist with start/end and duration.
- QC checklist stores: issue resolved, test drive completed, vehicle cleaned, notes.
- Job payload exposes timer logs and QC state for reporting.

## Sprint 2: Admin + Reporting Depth
Goal: complete owner/admin visibility requirements.

Scope:
- Admin web UI: garage approval/rejection/suspension and metrics view.
- Reports expansion: revenue by day, revenue by service type, mechanic productivity hours/jobs, repeat customer trend.
- Dashboard segmentation by role.

Acceptance criteria:
- Platform admin can manage garage lifecycle from UI.
- Reports endpoints return chart-ready data series.
- Owner dashboard shows measurable productivity and repeat metrics.

## Sprint 3: Messaging + Media Infrastructure
Goal: make transparency flows production usable.

Scope:
- S3 signed upload flow (replace raw URL photo input).
- WhatsApp + SMS integration abstraction and delivery logs.
- Tracking-link open tracking.

Acceptance criteria:
- Check-in and repair photo uploads go through secure object storage.
- Tracking links are actually delivered and logged.
- Link open analytics available for metric calculation.

## Sprint 4: Invoice + Reliability Hardening
Goal: launch-ready operations.

Scope:
- Invoice PDF generation and download pipeline.
- RBAC/security hardening and input validation pass.
- Ops: backups, health checks, error logging, baseline performance budgets.

Acceptance criteria:
- Invoice PDF generated from system data.
- Daily DB backup procedure documented and runnable.
- Basic production checklist passes with no critical gaps.

## Sprint 5: Pilot Readiness + PRD Closure
Goal: remove pilot go-live blockers and finish remaining MVP closure tasks.

Scope:
- Setup completion gate for operational APIs.
- Real pre-check-in photo upload flow.
- Pilot readiness endpoint and KPI closure.
- Backup verification and runbook hardening.

Acceptance criteria:
- Operational routes blocked until setup completion.
- Check-in photo flow uses upload intent + file upload.
- Pilot readiness endpoint reports config state.
- KPI set includes estimate approval and photo compliance metrics.

## Sprint 6 (Phase 1.5): Customer Account
Goal: optional customer self-service account.

Scope:
- OTP auth for customer account.
- Vehicle history and invoice download center.

Acceptance criteria:
- Customer can sign in with phone OTP.
- Historical jobs and invoices are available in account view.
