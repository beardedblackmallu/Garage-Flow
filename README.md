# Garage-Flow (GarageOS MVP)

Garage-Flow is a workshop operating system for end-to-end garage workflow digitization and customer transparency.

## Monorepo Structure
- `apps/api`: Node.js + Express + Prisma backend
- `apps/web`: Next.js frontend (staff dashboard + customer tracking)
- `packages/types`: shared TypeScript types
- `docs`: PRD, sprint, UAT, and runbook documentation

## MVP Capabilities Implemented
- Garage registration with trial initialization
- Setup wizard completion and operations lock until setup completion
- Role-based auth (Owner, Advisor, Mechanic, Platform Admin)
- Vehicle check-in with mandatory fields + minimum photo uploads
- Job lifecycle state machine from check-in to delivered
- Estimate creation + customer approve/reject/clarify actions with timestamps
- Invoice creation + PDF endpoint and delivery transitions
- Customer no-login tracking timeline by tokenized link
- Dashboard KPIs, reports, admin panel, readiness endpoint

## Local Setup
1. Start PostgreSQL:
```bash
docker compose up -d
```
2. Install dependencies:
```bash
npm install
```
3. Configure env files:
```bash
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env.local
```
4. Generate Prisma client + run migrations:
```bash
npm run db:generate
npm run db:migrate
```
5. Seed default platform admin:
```bash
npm run db:seed
```
6. Run both apps:
```bash
npm run dev
```
- API: `http://localhost:4000/api`
- Web: `http://localhost:3000`

## Default Seed Credentials
- Platform admin phone: `+910000000001`
- Password: `admin123`
