# GarageOS Permission Matrix

Last updated: 2026-03-07
Source of truth: backend route guards in `apps/api/src/modules/**/routes.ts`

## Roles
- `OWNER`
- `ADVISOR`
- `MECHANIC`
- `PLATFORM_ADMIN`
- `CUSTOMER` (OTP session token from customer-account flow)
- `PUBLIC` (no login token)

## Module-Level Matrix

| Module / Capability | Owner | Advisor | Mechanic | Platform Admin | Customer | Public |
|---|---|---|---|---|---|---|
| Auth login (`/auth/login`) | ✅ | ✅ | ✅ | ✅ | ❌ | ✅ |
| Garage registration (`/garages/register`) | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ |
| Garage setup wizard (`/garages/setup`) | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ |
| Team user creation (`/users` POST) | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ |
| Team list (`/users` GET) | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| Vehicle list (`/vehicles`) | ✅ | ✅ | ✅ | ❌ | ❌ | ❌ |
| Job card check-in (`/job-cards/check-in`) | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| Job card list (`/job-cards`) | ✅ | ✅ | ✅ (assigned scope) | ❌ | ❌ | ❌ |
| Assign mechanic (`/job-cards/:id/assign-mechanic`) | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| Job status update (`/job-cards/:id/status`) | ✅ | ✅ | ✅ | ❌ | ❌ | ❌ |
| Mechanic timer (`/job-cards/:id/timer`) | ❌ | ❌ | ✅ (assigned job only) | ❌ | ❌ | ❌ |
| QC checklist (`/job-cards/:id/qc-checklist`) | ✅ | ✅ | ✅ | ❌ | ❌ | ❌ |
| Job photo attach (`/job-cards/:id/photos`) | ✅ | ✅ | ✅ | ❌ | ❌ | ❌ |
| Photo upload intent (`/media/photos/upload-intent`) | ✅ | ✅ | ✅ | ❌ | ❌ | ❌ |
| Appointments settings read (`/appointments/settings` GET) | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| Appointments settings write (`/appointments/settings` POST) | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ |
| Appointment slots (`/appointments/slots`) | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| Appointment create/list/status update | ✅ | ✅ | List only | ❌ | ❌ | ❌ |
| Estimate create/update (`/estimates/:jobId`) | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| Estimate customer action (`/estimates/:jobId/action`) | ✅* | ✅* | ✅* | ✅* | ✅* | ✅* |
| Invoice create/update (`/invoices/:jobId`) | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| Invoice PDF (`/invoices/:jobId/pdf`) | ✅ | ✅ | ✅ | ✅ | ✅** | ✅** |
| Dashboard summary (`/dashboard/summary`) | ✅ | ✅ | ✅ | ❌ | ❌ | ❌ |
| Tracking timeline (`/dashboard/timeline/:token`) | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ |
| Reports overview (`/reports/overview`) | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| Maintenance rules/reminders | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| Service packages + purchase/consume/status | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| Mechanic analytics leaderboard | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| Admin garage controls + metrics (`/admin/*`) | ❌ | ❌ | ❌ | ✅ | ❌ | ❌ |
| Customer OTP request/verify (`/customer-account/*`) | ❌ | ❌ | ❌ | ❌ | ✅ | ✅ |
| Customer dashboard (`/customer-account/dashboard`) | ❌ | ❌ | ❌ | ❌ | ✅ | ❌ |
| Ops readiness (`/ops/readiness`) | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ |

## Important Notes

- `MECHANIC` cannot create check-ins, estimates, invoices, or users.
- Mechanic timer endpoint enforces assignment: user can run timer only on jobs where `assignedMechanicId === user.id`.
- Setup gate applies to most workshop operations (`requireGarageSetup`), so users cannot run operational flows until setup is completed.
- `Estimate action` endpoint is currently public by route guard. This is acceptable for current MVP tracking-link flow, but should be tightened before production.
- `Invoice PDF` is accessible with either:
  - valid workshop/admin bearer token, or
  - valid `trackingToken` query param.
- Customer account session is currently a lightweight bearer token from OTP verify; planned hardening is still pending.

## Endpoint Detail (Condensed)

- `POST /garages/register`: Public
- `POST /garages/setup`: Owner
- `POST /auth/login`: Public (returns JWT for staff/admin)
- `POST /users`: Owner
- `GET /users`: Owner, Advisor
- `GET /vehicles`: Owner, Advisor, Mechanic
- `POST /job-cards/check-in`: Owner, Advisor
- `GET /job-cards`: Authenticated staff; mechanic sees only assigned jobs
- `POST /job-cards/:jobId/assign-mechanic`: Owner, Advisor
- `POST /job-cards/:jobId/status`: Authenticated staff
- `POST /job-cards/:jobId/timer`: Mechanic
- `POST /job-cards/:jobId/qc-checklist`: Owner, Advisor, Mechanic
- `POST /job-cards/:jobId/photos`: Owner, Advisor, Mechanic
- `POST /media/photos/upload-intent`: Owner, Advisor, Mechanic
- `PUT /media/mock-upload/:key`: Public (signed token protected)
- `GET /appointments/settings`: Owner, Advisor
- `POST /appointments/settings`: Owner
- `GET /appointments/slots`: Owner, Advisor
- `POST /appointments`: Owner, Advisor
- `GET /appointments`: Owner, Advisor, Mechanic
- `POST /appointments/:appointmentId/status`: Owner, Advisor
- `POST /estimates/:jobId`: Owner, Advisor
- `POST /estimates/:jobId/action`: Public
- `POST /invoices/:jobId`: Owner, Advisor
- `GET /invoices/:jobId/pdf`: Tracking token or authorized staff/admin token
- `GET /dashboard/summary`: Authenticated staff
- `GET /dashboard/timeline/:trackingToken`: Public
- `GET /reports/overview`: Owner, Advisor
- `GET/POST /maintenance/*`: Owner, Advisor
- `GET/POST /packages/*`: Owner, Advisor
- `GET /mechanic-analytics/leaderboard`: Owner, Advisor
- `GET/POST /admin/*`: Platform Admin
- `POST /customer-account/request-otp`: Public
- `POST /customer-account/verify-otp`: Public
- `GET /customer-account/dashboard`: Customer session token
- `GET /ops/readiness`: Public
