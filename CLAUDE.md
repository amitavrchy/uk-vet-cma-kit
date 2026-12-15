# CLAUDE.md — uk-vet-cma-kit

## What this is
SaaS "CMA Compliance Kit" for UK independent vet businesses (≤14 practices). One source of truth for
price list (36-service template), parasiticide prices, pet-care plans and ownership info, which feeds:
public price-list page/widget, website JSON-LD/meta, printable reception PDF, RCVS Find a Vet feed.
Every change is audited. Compliance deadline for customers: **23 Mar 2027** (working day after 22 Mar 2027).
See README.md for the business brief. Currently an MVP **scaffold** — look for `TODO` markers.

## Layout
- `packages/shared` — pure TS domain logic, **no runtime deps, no I/O**. Put business rules here so they're unit-testable and usable by api + web.
  - `template.ts` (36 services), `csv.ts` (parser, mapping, import/export), `money.ts`, `jsonld.ts`, `audit.ts` (diffObjects), `rcvs.ts`, `deadline.ts`, `types.ts`
- `apps/api` — Express + Prisma (Postgres). `src/app.ts` builds the app; `routes/*` are thin; `services/*` hold rendering (PDF, public HTML) and audit helpers; `services/mappers.ts` converts Prisma rows → shared types.
  - Schema: `apps/api/prisma/schema.prisma`; seed: `prisma/seed.ts`.
- `apps/web` — Next.js 15 App Router admin. Pages are client components calling the API via `lib/api.ts`; selected practice id lives in localStorage (`usePracticeData` / `usePracticeId`).

## Commands (run from repo root)
- `npm install` (runs `prisma generate` via api postinstall)
- `npm run build` — shared → api (`prisma generate && tsc`) → web (`next build`). Must stay green.
- `npm test` — Vitest over `packages/*/test` and `apps/api/test`. `@cma/shared` is aliased to its **source** in `vitest.config.ts`, so tests need no build and **no DB**.
- `npm run db:up` / `db:migrate` / `db:seed`; `npm run dev:api` (port 4000), `npm run dev:web` (port 3000)
- Env: copy `.env.example` → `apps/api/.env` and `apps/web/.env.local`. Never commit real secrets.

## Conventions
- **Money is integer pence (inc. VAT)** everywhere (`pricePence`). Use `parsePriceToPence` / `formatPence`.
- **Every mutation of PriceItem / Business (ownership) / Practice / CarePlan must call `recordAudit(tx, …)` inside the same `prisma.$transaction`.** No-op updates write no row. Source = `ui` | `csv` | `api` | `seed`.
- Whitelist request fields with `pick(body, FIELDS)` (no mass assignment).
- Async route handlers wrap with `ah()`; throw `HttpError(status, msg)` for client errors.
- `getPrisma()` is lazy — importing modules must never require a DB (keeps build/tests DB-free).
- Escape all user data in HTML (`widget.service.ts`) and JSON-in-script (`safeJsonForScript`).
- Business rule: max 14 practices per Business (`MAX_PRACTICES_PER_BUSINESS`).
- Shared package compiles to CommonJS (`dist/`); web consumes it via `transpilePackages`.
- Add unit tests for new shared logic; keep tests DB-free (DB integration tests: TODO, separate config).

## Open compliance TODOs
- 36 services must be reconciled with the final CMA Order schedule (`packages/shared/src/template.ts`).
- RCVS feed format is a draft (`packages/shared/src/rcvs.ts`).
- Bank holidays not yet in `deadline.ts`.
- Auth is a placeholder bearer token (`apps/api/src/lib/auth.ts`); no tenant scoping yet.
