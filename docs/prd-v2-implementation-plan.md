# GarageOS v2 Implementation Plan

Version: 2.0
Date: 2026-03-03
Dependency: GarageOS v1 stable baseline

## Objective
Build revenue acceleration and customer retention capabilities on top of v1 without regressing core workshop operations.

## Delivery Principles
- Preserve existing v1 workflow and Lovable-aligned UI language.
- Release in vertical slices with measurable outcomes per sprint.
- Introduce v2 modules behind feature toggles/config guards where needed.
- Keep production readiness checks explicit in docs and runbooks.

## Module Roadmap

### Sprint v2.1: Appointment & Capacity Management
Scope:
- Appointment entity and status flow (`SCHEDULED`, `ARRIVED`, `CANCELLED`, `COMPLETED`).
- Garage capacity config (working hours, max/hour, max/day, bay count aware checks).
- Slot availability API and overbooking prevention.
- Advisor-facing appointment UI skeleton.

Acceptance:
- Booking blocked on slot conflicts and capacity limits.
- Slot API returns available utilization view.
- Appointment state changes are audit-safe and role-restricted.

### Sprint v2.2: Preventive Maintenance Engine
Scope:
- Maintenance rules per garage/service type.
- Due reminder generation pipeline.
- Daily scheduler job skeleton + SMS/push abstraction hook.
- Customer upcoming-services API.

Acceptance:
- Due and overdue reminders generated deterministically.
- Reminder status lifecycle observable via API/reporting.

### Sprint v2.3: Revenue Analytics Expansion
Scope:
- Job-level cost fields (`totalCost`, `partsCost`, `labourCost`, `marginPercentage`).
- Revenue dashboard widgets: avg ticket, rev/mechanic, rev/service type, repeat %.
- Margin insights (job and monthly aggregate).

Acceptance:
- Dashboard responses return chart-ready and widget-ready values.
- Margin math validated against sample fixture set.

### Sprint v2.4: Customer App v2 Foundations
Scope:
- Phone OTP auth flow and customer account model.
- Multi-vehicle account view APIs.
- Vehicle dashboard data contract (spend, history, upcoming services, warranty tracker).
- Health score v2 MVP calculation service.

Acceptance:
- OTP session flow works end-to-end with expiry/rate-limit guards.
- Customer account can list multiple linked vehicles.

### Sprint v2.5: AMC & Service Packages
Scope:
- Package management (create/list/update archive).
- Customer package purchase and visit consumption.
- Package validity and remaining usage tracker.
- Payment gateway integration interface (provider-agnostic adapter first).

Acceptance:
- Package lifecycle and usage rules enforced by API.
- Expiry and visit limits reflected in customer views.

### Sprint v2.6: Mechanic Performance Analytics
Scope:
- Metrics: jobs completed, avg repair time, revenue generated, rework rate (7-day reopen).
- Leaderboard APIs for owner dashboard.
- Daily analytics snapshot job.

Acceptance:
- Leaderboard endpoint returns deterministic rankings per garage.
- Rework metric definition documented and test-covered.

## Cross-Cutting Architecture Additions
- Scheduled job subsystem for daily reminders and analytics snapshots.
- Push notification adapter with SMS fallback path.
- New DB indexes on `vehicleId`, `garageId`, appointment time windows, reminder due dates.
- Readiness endpoint extension for v2 dependencies (OTP provider, push provider, scheduler health).

## Performance & Reliability Targets
- Dashboard p95 load < 2 seconds.
- Appointment conflict check at request time with indexed queries.
- Reminder engine executes daily with observable run logs.

## PRD-to-Engineering Traceability
- All v2 epics must map to: API spec delta, schema migration, UI screens, and test cases.
- Sprint docs live under `docs/sprints/` and include: goal, scope, APIs, schema, risks, acceptance.

## Immediate Next Build (Now)
- Add v2 schema foundation entities and enums.
- Add Appointment module APIs and UI skeleton (v2.1).
- Add Sprint v2.1 documentation and acceptance checklist.
