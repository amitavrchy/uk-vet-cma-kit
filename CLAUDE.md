# CLAUDE.md — uk-vet-cma-kit

## What this is
SaaS "CMA Compliance Kit" for UK independent vet businesses (≤14 practices). One source of truth for
price list (36-service template), parasiticide prices, pet-care plans and ownership info, which feeds:
public price-list page/widget, website JSON-LD/meta, printable reception PDF, RCVS Find a Vet feed.
Every change is audited. Compliance deadline for customers: **23 Mar 2027** (working day after 22 Mar 2027).
See README.md for the business brief. Currently an MVP **scaffold** — look for `TODO` markers.

## Layout
- `packages/shared` — pure TS domain logic, **no runtime deps, no I/O**. Put business rules here so they're unit-testable and usable by api + web.
  - `template.ts` (official 36 Schedule 1 services), `pricelist.ts`, `parasiticides.ts`, `careplans.ts`, `practice.ts`, `compliance.ts` (checklist), `deadline.ts` (working days + bank holidays), `csv.ts` (parser, PMS presets, diff), `rcvs.ts`, `jsonld.ts`, `audit.ts`, `auth.ts` (roles/permissions), `billing.ts`, `sources.ts` (citations), `money.ts`, `validate.ts`, `types.ts`
- `apps/api` — Express + Prisma (Postgres). `src/app.ts` builds the app; `routes/*` are thin; `services/*` hold rendering, bundle loading, audit helpers; `services/mappers.ts` converts Prisma rows → shared types.
  - Schema `apps/api/prisma/schema.prisma`, migrations `prisma/migrations`, seed `prisma/seed.ts` (idempotent; resets demo orgs DEMO0001/DEMO0002).
- `apps/web` — Next.js 15 App Router admin (client components, `lib/api.ts`, `lib/auth.tsx`).
- `docs/COMPLIANCE_SOURCES.md` (requirement → Article/URL), `docs/RCVS_FIND_A_VET.md` (assumed export format).

## Commands (run from repo root)
- `npm install` (runs `prisma generate` via api postinstall)
- `npm run build` — shared → api → web. Must stay green.
- `npm test` — Vitest over `packages/*/test` and `apps/api/test`; `@cma/shared` is aliased to source in `vitest.config.mts`; **no DB needed**.
- `npm run db:up` (Postgres on host port **55432**) / `db:migrate` / `db:seed`; `npm run dev:api` (4000), `npm run dev:web` (3000)
- Env: copy `.env.example` → `apps/api/.env` and `apps/web/.env.local`. Never commit real secrets. Demo logins are in README.md.

## Conventions
- **Money is integer pence (inc. VAT)** (`pricePence`). Use `parsePriceToPence` / `formatPence`.
- **Service names/categories come only from `SCHEDULE_SERVICES`** (Order Art 7(2)(a): no free text). Don't add services.
- **Every mutation of PriceItem / Organisation (ownership) / Practice / CarePlan / Parasiticide / users must call `recordAudit(tx, …)` inside the same `prisma.$transaction`.** No-op updates write no row. Source = `ui` | `csv` | `api` | `seed`.
- **Tenant isolation:** every `/api` route resolves the practice/org through the authenticated user's organisation (and practice scope for PRACTICE_MANAGER/VIEWER). Never query by id alone. Public routes are read-only and only serve published practices.
- Whitelist request fields with `pick(body, FIELDS)` (no mass assignment). Async handlers wrap with `ah()`; throw `HttpError(status, msg)`.
- `getPrisma()`/PrismaClient use must never be required at import time of shared code or tests.
- Escape all user data in HTML and JSON-in-script (`safeJsonForScript`).
- Max 14 practices per organisation (`MAX_PRACTICES_PER_BUSINESS`).
- Shared package compiles to CommonJS (`dist/`); web consumes it via `transpilePackages`.
- Add unit tests for new shared logic; keep tests DB-free.

## Known assumptions / open items
- RCVS Find a Vet format is assumed (spec unpublished) — `rcvs.ts`, docs/RCVS_FIND_A_VET.md.
- PMS CSV presets are best-effort header guesses.
- Bank holidays are an embedded England & Wales 2026–2028 list in `deadline.ts`; extend it before 2029.
- Billing is a Stripe stub (off by default). No DB integration tests yet.
