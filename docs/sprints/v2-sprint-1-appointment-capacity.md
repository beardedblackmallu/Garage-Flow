# Sprint v2.1: Appointment & Capacity Management

Status: In Progress

## Sprint Goal
Enable predictable vehicle inflow by adding appointment booking with real-time capacity checks and slot visibility.

## Scope
- New appointment module in API.
- Capacity configuration per garage:
  - working hours start/end
  - max cars per hour
  - max cars per day
  - bay-aware overlap checks
- Appointment status lifecycle:
  - `SCHEDULED`
  - `ARRIVED`
  - `CANCELLED`
  - `COMPLETED`
- Slot discovery endpoint for advisor booking.
- Workshop web UI skeleton for appointments.

## API Surface (Planned)
- `GET /api/appointments/settings`
- `POST /api/appointments/settings`
- `GET /api/appointments/slots?date=YYYY-MM-DD&durationMinutes=60`
- `POST /api/appointments`
- `GET /api/appointments?date=YYYY-MM-DD`
- `POST /api/appointments/:appointmentId/status`

## Data Model Additions
- `Appointment`
  - `id`, `garageId`, `vehicleId`, `serviceType`, `startTime`, `expectedDuration`, `status`, `advisorId`
- `Garage` settings fields
  - `workingHoursStart`, `workingHoursEnd`, `maxCarsPerHour`, `maxCarsPerDay`

## Capacity Logic Rules
- Reject booking if:
  - daily booking count reaches `maxCarsPerDay`
  - same-hour booking count reaches `maxCarsPerHour`
  - overlapping active appointments exceed service bay count
- Slot API returns availability and utilization summary for requested date.

## UI Deliverables
- New appointment page with:
  - capacity settings form
  - available slots view
  - appointment booking form
  - daily appointment list with status update actions

## Risks
- Time zone handling for slot boundaries.
- Busy-hour overlap calculations under concurrent booking requests.

## Acceptance Criteria
- Overbooking prevention works across day/hour/bay constraints.
- Advisors can create appointments and move status to `ARRIVED`.
- Owners/advisors can view day-wise utilization and available slots.
- Existing v1 workflow remains unaffected.
