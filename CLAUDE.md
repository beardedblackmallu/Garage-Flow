CLAUDE.md

This file is your project briefing. Read it before doing anything else in this repo.

## 1. What we're building

Garage-Flow (GarageOS) is a B2B SaaS workshop operating system for mid-sized multi-brand auto garages in India (20+ cars/day). It digitises the full repair lifecycle (check-in → estimate → repair → QC → invoice → delivery) and gives customers a real-time, login-free tracking link.

Two distinct user surfaces, one codebase:

1. Workshop staff (Owner, Service Advisor, Mechanic) — internal dashboard
2. End customers — tokenised, no-login tracking page accessed via SMS/WhatsApp link

The platform also has a Platform Admin role for approving garages, monitoring subscriptions, and suspending accounts.

This is a solo founder project. Pragmatic > perfect. Ship-ready > clever.

## 2. Stack

- Frontend: Next.js (App Router), React, TypeScript, mobile-first responsive (tablets are the primary staff device)
- Backend: Node.js + Express, TypeScript, REST API
- Database: PostgreSQL via Prisma ORM
- Auth: JWT-based, role-based access control (RBAC)
- Image storage: AWS S3 (currently stubbed; real integration is Phase 1.5)
- Customer messaging: WhatsApp Business API + SMS gateway fallback (currently stubbed)
- Local dev: Docker Compose for Postgres
- Language: TypeScript everywhere (~97% of the codebase)

## 3. Repo layout

```
/apps
  /api          → Express backend, Prisma schema, all modules
    /prisma     → schema.prisma, migrations, seed.ts
    /src
      /modules  → auth, garages, users, job-cards, estimates, invoices, dashboard, reports, admin
      /middleware
  /web          → Next.js frontend
    /app
      /login
      /dashboard
      /track/[token]   → customer no-login tracking page
/packages
  /types        → shared TypeScript types between api and web
/docs           → PRD, implementation plan, API spec, data model, QA checklist
/scripts        → bootstrap/dev helpers
docker-compose.yml
```

When adding a feature, edit in the right place:

- New API endpoint → `apps/api/src/modules/<module>/routes.ts`
- New shared type → `packages/types/src/index.ts`, then consume in both apps
- New UI page → `apps/web/app/<route>/page.tsx`
- Schema change → `apps/api/prisma/schema.prisma`, then run `npm run db:migrate`

## 4. Core domain model

The job card is the central entity. Its lifecycle is a strict state machine:

```
Checked-In → Awaiting Customer Approval → In Repair → QC → Ready for Pickup → Delivered
```

Every status transition is timestamped and audited. Estimate approve/reject/clarify actions are also timestamped. Do not allow status changes outside this flow without an explicit reason — disputes are the #1 problem we're solving.

Key entities: `Garage`, `User` (Owner/Advisor/Mechanic/Admin), `Customer`, `Vehicle`, `JobCard`, `Estimate`, `Invoice`, `Photos`, `StatusLog`.

## 5. Commands you'll actually use

```bash
# First-time setup
docker compose up -d
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env.local
npm install
npm run db:generate
npm run db:migrate
npm run db:seed

# Daily dev
npm run dev                # runs both api and web concurrently
npm run dev:api            # api only
npm run dev:web            # web only

# Database
npm run db:migrate         # apply schema changes
npm run db:generate        # regenerate Prisma client after schema edit
npm run db:seed            # reseed (destructive)

# Health checks
curl http://localhost:4000/api/health
open http://localhost:3000
```

Seed credentials (platform admin): `+910000000001` / `admin123`

## 6. Conventions

- TypeScript strict. No `any` unless commented with a reason.
- Shared types live in `packages/types`. If a type is used in both api and web, it belongs here. Don't duplicate.
- API responses follow the same envelope. Match existing routes — don't invent a new shape.
- Validation at route boundaries. Validate request bodies before hitting business logic.
- Errors: return proper HTTP status codes + a structured error body. Never leak stack traces in responses.
- RBAC: every protected route checks role via the auth middleware. New routes must declare which roles can access them.
- Migrations: never edit an existing migration. Create a new one.
- Commits: small, focused, conventional commit style (`feat:`, `fix:`, `chore:`, `refactor:`). One logical change per commit.
- Don't auto-format the whole repo in unrelated PRs. Keep diffs reviewable.

## 7. Definition of done

Before saying a feature is complete, verify:

- [ ] Builds cleanly (`npm run build` in both apps)
- [ ] Migrations apply on a fresh DB
- [ ] Seed still works
- [ ] No new TypeScript errors
- [ ] Manual test of the happy path
- [ ] At least one edge case considered and handled (empty state, unauthorized, network failure)
- [ ] Tablet-width responsive check for any new UI (staff use tablets, not desktops)
- [ ] If it touches the JobCard lifecycle, the state machine is still valid

## 8. Strict MVP scope — DO NOT BUILD

These are explicitly out of scope until the first 20 pilot garages are onboarded and the success metrics are hit. If a request would expand scope into any of these, flag it and ask before proceeding:

- Public marketplace / garage discovery
- Parts supplier integration
- Insurance workflow
- EV diagnostics
- AI pricing engine
- Loyalty programs
- Embedded financing
- Multi-country localisation
- Mobile native apps (web responsive is the answer)

## 9. Current priorities (Phase 1.5)

In rough order:

1. Pilot-readiness hardening — error handling, edge cases, tablet responsiveness, empty states
2. OTP-based customer login (optional account creation post-delivery)
3. Real WhatsApp Business API + SMS gateway integration (currently stubbed)
4. Real AWS S3 image upload pipeline (currently stubbed)
5. Invoice PDF generation in production
6. Production deployment + monitoring + daily DB backup

Anything outside this list — ask before building.

## 10. How to work with me (the human)

- I'm a solo founder. I don't have an engineering team to review your PRs. Be conservative.
- Ask before destructive operations — dropping tables, mass deletes, force-pushing, rewriting history.
- Don't silently install new dependencies. Flag them, explain why, wait for a nod.
- Surface trade-offs. If there's a faster way and a cleaner way, tell me both and let me pick.
- End sessions with a short status note — what changed, what's next, anything I should know before the next session.
- If you find this `CLAUDE.md` is wrong or outdated during a session, propose an edit to it as part of your work.
