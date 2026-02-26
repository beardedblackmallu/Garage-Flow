# Pilot Go-Live Closure Plan

Date: February 26, 2026

## P0 Blockers (Must close before pilot)
1. Real provider configuration
- Owner: Engineering + Ops
- Task: set `WHATSAPP_PROVIDER_URL`, `SMS_PROVIDER_URL`, `PROVIDER_API_KEY`
- Validation: `GET /api/ops/readiness` shows messaging configured true.

2. Real S3 configuration
- Owner: Engineering + Infra
- Task: set AWS env keys and bucket
- Validation: `GET /api/ops/readiness` shows `s3Configured: true`; upload-intent returns `storageProvider: AWS_S3`.

3. Strict setup lock behavior
- Owner: Backend
- Task: verify non-setup garages are blocked from operational APIs.
- Validation: operational endpoints return 403 until setup complete.

## P1 Blockers (Pilot week)
1. Check-in photo UX uses file upload flow
- Owner: Frontend
- Status: implemented (dashboard check-in file upload + upload-intent).
- Validation: submit check-in with local images only.

2. Performance evidence
- Owner: QA
- Task: run `scripts/perf-smoke.sh` and capture baseline report.

3. Backup execution evidence
- Owner: Ops
- Task: run `scripts/backup-db.sh` with valid `DATABASE_URL` and verify output file.

## Exit Criteria
- `readyForPilot` from `/api/ops/readiness` is true.
- UAT smoke passes.
- Perf smoke results documented.
- Backup script validated at least once.
