# QA and Launch Checklist

## Functional
- Garage registration + owner login works.
- Setup wizard stores templates and unlock flag.
- Check-in enforces mandatory fields and photo minimum.
- Estimate approval updates status and timestamps.
- Status transition rejects invalid jumps.
- Invoice creation sets job to ready for pickup.
- Delivery sets final status and delivery timestamp.
- Tracking page works without login.

## Security
- Validate JWT expiry and role guard behavior.
- Verify unauthorized access to garage-scoped records is blocked.
- Enforce strong secrets in non-dev environments.

## Reliability
- Postgres backup scheduled daily.
- Error logs centrally captured.
- Health endpoint wired to monitoring.

## Performance
- API p95 latency < 500ms for dashboard and job list under pilot load.
- Web page load target < 2s on 4G for tracking page.

## Pilot Instrumentation
- Digitized job completion rate.
- Tracking link open rate.
- Estimate digital approval rate.
- Photo compliance percentage.
