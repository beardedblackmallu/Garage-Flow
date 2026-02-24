# API Specification (MVP)

Base URL: `/api`

## Auth
- `POST /auth/login`
  - body: `{ phone, password }`
  - response: `{ token, user }`

## Garages
- `POST /garages/register`
  - creates garage + owner user + trial timestamps
- `POST /garages/setup` (OWNER)
  - body: standard services + labour templates + optional logo URL

## Users
- `POST /users` (OWNER)
  - create advisor/mechanic
- `GET /users` (OWNER/ADVISOR)
  - list garage users

## Job Cards
- `POST /job-cards/check-in` (OWNER/ADVISOR)
  - required fields per PRD including min 2 photo URLs
- `GET /job-cards` (authenticated)
  - optional query `status`
- `POST /job-cards/:jobId/assign-mechanic` (OWNER/ADVISOR)
- `POST /job-cards/:jobId/status` (authenticated)
- `POST /job-cards/:jobId/photos` (OWNER/ADVISOR/MECHANIC)

## Estimates
- `POST /estimates/:jobId` (OWNER/ADVISOR)
- `POST /estimates/:jobId/action` (public via tracking workflow)
  - action: `APPROVED|REJECTED|NEEDS_CLARIFICATION`

## Invoices
- `POST /invoices/:jobId` (OWNER/ADVISOR)

## Dashboard + Tracking
- `GET /dashboard/summary` (authenticated)
- `GET /dashboard/timeline/:trackingToken` (public)

## Reports
- `GET /reports/overview` (OWNER/ADVISOR)

## Platform Admin
- `GET /admin/garages`
- `POST /admin/garages/:id/status`
- `GET /admin/metrics`
