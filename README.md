# GarageOS MVP

GarageOS is a workshop operating system for end-to-end garage workflow digitization and customer transparency.

## Monorepo Structure
- `apps/api`: Node.js + Express + Prisma backend
- `apps/web`: Next.js frontend (staff dashboard + customer tracking)
- `packages/types`: shared TypeScript types
- `docs`: PRD-to-build documentation and launch checklist

## MVP Capabilities Implemented
- Garage registration with trial initialization
- Setup wizard completion endpoint
- Role-based auth (Owner, Advisor, Mechanic, Platform Admin)
- Vehicle check-in with mandatory fields + photo minimum
- Job lifecycle state machine from check-in to delivered
- Estimate creation + customer decision actions with timestamps
- Invoice creation and ready-for-pickup transition
- Customer no-login tracking timeline by tokenized link
- Dashboard summary widgets and basic reporting endpoint
- Platform admin garage and metrics endpoints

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

## Suggested Next Build Steps
1. Integrate real WhatsApp/SMS providers and S3 upload signed URLs.
2. Add OTP-based customer account (Phase 1.5).
3. Add invoice PDF generation and payment gateway integration.
4. Add full E2E test coverage for lifecycle flows.
