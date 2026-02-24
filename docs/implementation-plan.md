# GarageOS MVP Implementation Plan

## Scope Mapping
- Included MVP: garage onboarding, setup wizard, role-based users, check-in, estimate workflow, repair lifecycle, customer tracking page, invoice and delivery, dashboard, basic reports, admin panel.
- Deferred to Phase 1.5: optional customer OTP account.
- Explicitly out of scope: marketplace, supplier/insurance integrations, AI pricing, loyalty, financing.

## Epics and User Stories

### Epic 1: Foundation and Access Control
1. As a platform admin, I can login and manage garage approval/suspension.
2. As a garage owner, I can register my garage and receive trial access.
3. As a garage owner, I can add advisors and mechanics with role-based access.

Acceptance criteria:
- JWT auth with role checks for every protected route.
- Owner can only access own garage data.
- Mechanic only sees assigned jobs.

### Epic 2: Garage Onboarding and Setup Wizard
1. As a garage owner, I can submit garage profile fields required by PRD.
2. As a garage owner, I can complete setup wizard with service list, labour templates, and logo.

Acceptance criteria:
- Garage receives unique `garageCode` and 30-day trial timestamp.
- Setup completion flag stored and queryable.

### Epic 3: Job Card and Repair Workflow
1. As an advisor, I can check in a vehicle with mandatory details and minimum two photos.
2. As an advisor, I can assign a mechanic and move jobs through defined statuses.
3. As a mechanic, I can update progress and upload repair/QC photos.

Acceptance criteria:
- Status transitions are constrained by state machine.
- Every status change writes audit log with timestamp and actor.
- Tracking token generated on check-in.

### Epic 4: Diagnosis and Estimate Approval
1. As an advisor, I can create/update estimates with parts/labour/tax breakdown.
2. As a customer, I can approve, reject, or request clarification using public link.

Acceptance criteria:
- Estimate action is timestamped.
- Approved estimate auto-moves job to `IN_REPAIR`.

### Epic 5: Invoice, Delivery, and Service History
1. As an advisor, I can generate invoice and capture payment mode/status.
2. As an advisor, I can mark delivered and close job lifecycle.

Acceptance criteria:
- Invoice linked one-to-one with job card.
- Delivery timestamp saved at final transition.

### Epic 6: Dashboard, Reporting, and Metrics
1. As owner/advisor, I can view operational KPI cards.
2. As owner, I can view basic reports and repeat customer percentage.

Acceptance criteria:
- Summary API returns today's jobs, pending approvals, in progress, delivered, daily and MTD figures.

## Delivery Roadmap (8 Weeks)
1. Week 1: project setup, schema, auth, garage registration, user management.
2. Week 2: check-in flow + status machine + photo model.
3. Week 3: estimates + customer approval actions.
4. Week 4: invoice + delivery + timeline tracking API.
5. Week 5: dashboard and reports APIs, admin APIs.
6. Week 6: web dashboard screens and customer tracking UI.
7. Week 7: tests, seed data, observability hooks, hardening.
8. Week 8: UAT fixes, launch checklist, pilot onboarding.

## Non-Functional Work Items
- Add p95 latency tracking on API routes.
- Configure daily DB backup in deployment environment.
- Enforce security headers and strict JWT secret policy.
- Add object storage signed URLs for production photo uploads.
