# Sprint 5: Pilot Readiness + PRD Closure

Status: In Progress

## Sprint Goal
Close pilot go-live blockers and complete remaining MVP PRD items while preserving the Lovable-aligned visual system.

## Scope
- Enforce setup wizard completion before operational workflows.
- Replace check-in photo placeholder URLs with upload-intent based file uploads.
- Add pilot readiness endpoint for infra/config validation.
- Expand reports KPIs:
  - average estimate approval time
  - photo upload compliance
  - trend series for both
- Implement post-registration login credential dispatch.
- Harden backup process and add backup verification script.
- Complete PRD gap review and produce residual checklist.

## Delivered This Sprint
- `requireGarageSetup` middleware added and applied to operational routes.
- Check-in UI updated for real file uploads via upload intents.
- Upload-intent API supports pre-check-in uploads (`jobId` optional).
- `GET /api/ops/readiness` added for pilot readiness checks.
- Reports API and UI expanded for approval-time and photo-compliance KPIs.
- Garage registration now triggers automatic login credential dispatch with channel/status feedback.
- Final UI polish completed on core pages for loading, empty, error, and success states under Lovable theme consistency.
- Backup script improved (local `pg_dump` with Docker fallback).
- Backup verification script added.

## Files
- apps/api/src/middleware/auth.ts
- apps/api/src/modules/job-cards/routes.ts
- apps/api/src/modules/estimates/routes.ts
- apps/api/src/modules/invoices/routes.ts
- apps/api/src/modules/dashboard/routes.ts
- apps/api/src/modules/reports/routes.ts
- apps/api/src/modules/media/routes.ts
- apps/api/src/modules/ops/routes.ts
- apps/api/src/modules/messaging/service.ts
- apps/api/src/modules/garages/routes.ts
- apps/api/src/routes/index.ts
- apps/web/app/globals.css
- apps/web/app/dashboard/page.tsx
- apps/web/app/admin/page.tsx
- apps/web/app/reports/page.tsx
- apps/web/app/setup/page.tsx
- apps/web/app/track/[token]/page.tsx
- apps/web/app/register/page.tsx
- scripts/backup-db.sh
- scripts/verify-backup.sh
- docs/runbooks/reliability-backup-runbook.md

## Validation Evidence
- API lint: pass
- Web typecheck: pass
- UAT smoke: pass
- Backup create + verify: pass
- Perf smoke: pass (baseline pages under target budget in local checks)

## Remaining for Pilot Go-Live
- Configure real providers and verify:
  - WhatsApp Business API credentials
  - SMS fallback provider credentials
  - AWS S3 bucket/IAM production credentials
- Production deployment hardening:
  - SSL domain and environment secret management
  - Scheduled daily backup automation on host/CI
  - Monitoring and alerting setup

## Design System Note
- All new pages/components in this sprint follow the same Lovable-derived palette, typography, cards, spacing, and button/input patterns used in existing implemented flows.
