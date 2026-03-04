# Sprint v2.2: Preventive Maintenance Engine

Status: Implemented (Core)

## Delivered
- Maintenance rule APIs (`/maintenance/rules` GET/POST).
- Reminder listing and status update APIs.
- Daily reminder generation endpoint (`/maintenance/reminders/run-daily`).
- Workshop maintenance UI page for rule creation and reminder operations.

## Notes
- Reminder generation currently runs via API trigger endpoint (scheduler wiring can call this daily).
- Push/SMS delivery adapters are represented in architecture/env but not fully provider-wired.
