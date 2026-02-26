# Sprint 4: Invoice PDF + Reliability Hardening

Status: Completed

## Sprint Goal
Complete launch-critical infrastructure and billing deliverables while preserving existing product workflows and design language.

## Scope Delivered
- Invoice PDF generation endpoint from invoice/job data.
- Invoice creation now auto-wires downloadable invoice URL when not provided.
- S3 presigned upload integration support added with automatic fallback to mock mode.
- Messaging abstraction hardened with provider-ready adapters and mock fallback.
- Security and reliability middleware added:
  - Helmet headers
  - API rate limiter
  - Request ID + latency logging
- Backup runbook and executable backup script added.

## Files
- apps/api/src/modules/invoices/pdf.ts
- apps/api/src/modules/invoices/routes.ts
- apps/api/src/modules/media/routes.ts
- apps/api/src/modules/messaging/service.ts
- apps/api/src/middleware/security.ts
- apps/api/src/middleware/request-logger.ts
- apps/api/src/app.ts
- apps/api/src/config/env.ts
- apps/api/.env.example
- scripts/backup-db.sh
- docs/runbooks/reliability-backup-runbook.md

## Migration
- apps/api/prisma/migrations/20260226110908_sprint3_messaging_media/migration.sql

## New/Updated API Surface
- `GET /api/invoices/:jobId/pdf` (supports auth or `trackingToken` query)
- `POST /api/media/photos/upload-intent` (S3 when configured, mock fallback)
- `PUT /api/media/mock-upload/:key` (mock mode)

## PRD Coverage
- Invoice output now downloadable via generated PDF endpoint.
- Messaging and media foundations are provider-ready for production integration.
- Reliability baseline and backup process are now documented and executable.

## Notes
- Visual design remains aligned with the Lovable-derived theme system (no alternate styles introduced).
