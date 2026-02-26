# Reliability and Backup Runbook

## Security Baseline
- Helmet security headers enabled globally.
- API rate limiting enabled on `/api` routes.
- Request tracing logs include request ID and response time.

## Database Backup Procedure
1. Run:
   - `scripts/backup-db.sh`
2. Verify:
   - `scripts/verify-backup.sh`
3. Confirm latest SQL exists in `backups/`.

## Restore Procedure (manual)
1. Prepare target DB.
2. Run:
   - `psql <DATABASE_URL> < backups/<backup-file>.sql`

## Readiness Check
- `GET /api/ops/readiness` for integration readiness flags.

## Operational Notes
- Schedule backups with cron/automation outside app runtime.
- Keep retention policy externally managed (e.g., 14/30-day retention + cloud sync).
- Use `x-request-id` and structured logs for incident correlation.
