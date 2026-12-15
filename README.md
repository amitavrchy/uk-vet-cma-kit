# uk-vet-cma-kit — CMA Compliance Kit for UK independent vet practices

SaaS that helps **independent UK veterinary businesses (groups of ≤14 practices)** meet the CMA's
veterinary-market transparency remedies: one source of truth for the price list, parasiticide
prices, pet-care-plan info and ownership info → website widget, website metadata, printable
reception list and an RCVS *Find a Vet* feed, with a full change log.

> **Status: MVP scaffold (v0.1.0).** Models, endpoints and basic admin pages exist and build/test
> green, but this is *not* production-ready — see [MVP status](#mvp-status).

---

## Business brief

### Demand / regulatory driver
- **CMA Order published 22 Sep 2026.** For small vet businesses the compliance date for
  *ownership info, practice info, price list, parasiticide price list and pet-care-plan info* is the
  **working day after 22 March 2027 → Tuesday 23 March 2027** (≈98 days from 15 Dec 2026).
- Rules the product targets:
  - The price list must be reachable within **a maximum of 1 click from the homepage**.
  - **Ownership info** must appear on the homepage **and in website metadata**.
  - Data must be provided for **RCVS Find a Vet**.
- Consultation insight: maintaining the **PMS, website and printed list separately can cause
  accidental breaches** → the core value is a *single source of truth* feeding every output.

### Product
- Price-list editor with a **36-service standard template**
- **CSV import/export** from the PMS (generic column mapping; per-PMS presets later)
- **Parasiticide price list** and **pet-care-plan info**
- **Ownership info** + schema.org **JSON-LD / meta** snippet for the practice website
- **Embeddable public price-list page/widget** (link from homepage = 1 click)
- **Printable reception PDF** (generated from the same data)
- **Change log / audit trail** for every price/ownership change
- **RCVS Find a Vet export feed**

### Buyer
Independent practice owner / practice manager of a business with **14 or fewer practices**
(large corporate groups are out of scope — they build in-house).

### Pricing (owner's assumption)
**£395 one-off setup + £29/month** per practice.

### Wedge / differentiation
- Deadline-driven, narrow, "done-for-you" compliance — not another PMS or website builder.
- Single source of truth eliminating PMS ↔ website ↔ printed-list drift (the breach risk raised in consultation).
- Works with *any* website (link / iframe / `<head>` snippet) and *any* PMS (CSV), so no integration blockers.
- Audit trail gives the practice evidence of compliance if challenged.

### Risks
- **Hard deadline**: value peaks before 23 Mar 2027; must ship and onboard fast. After that, retention depends on ongoing maintenance value (price changes, audit trail, RCVS feed).
- **Spec uncertainty**: exact standardised-service definitions and RCVS data format must match the final Order/RCVS guidance (TODOs in code).
- **Competition**: PMS vendors and vet-website agencies may bundle a free compliance feature.
- **Integration friction**: PMS CSV exports vary widely; bad imports = wrong public prices.
- **Liability**: customers may treat the tool as legal advice — needs clear T&Cs and "you remain responsible" messaging.
- Small market + price sensitivity of independents; churn after the deadline.

### Revenue scenario (owner's assumption)
100 practices × (£395 setup + £29/mo):
- Setup: 100 × £395 = **£39,500** one-off
- Recurring: 100 × £29 = **£2,900 MRR ≈ £34,800 ARR**
- Year-1 total ≈ **£74,300** (if all 100 onboard at start)

---

## Stack

| Layer | Tech |
|---|---|
| Monorepo | npm workspaces, TypeScript 5 |
| Shared domain logic | `packages/shared` (pure TS, no deps): template, CSV, JSON-LD, audit diff, RCVS feed, deadline |
| API | `apps/api` — Express 4 + Prisma 6 (PostgreSQL), pdfkit for PDFs |
| Admin web | `apps/web` — Next.js 15 (App Router) + React 19 |
| Tests | Vitest (no DB required) |
| Local DB | Postgres 16 via `docker-compose.yml` |

```
.
├── apps/
│   ├── api/          Express API + Prisma schema/seed, PDF + public widget rendering
│   └── web/          Next.js admin (price editor, import, ownership, snippets, audit…)
├── packages/
│   └── shared/       Pure domain logic shared by api + web (+ unit tests)
├── docker-compose.yml
├── .env.example
└── vitest.config.ts
```

## Setup & run

Requirements: Node ≥ 20, npm ≥ 10, Docker (for Postgres).

```bash
npm install                         # also runs `prisma generate`
cp .env.example apps/api/.env       # API + Prisma read apps/api/.env
cp .env.example apps/web/.env.local # NEXT_PUBLIC_API_URL for the admin
npm run db:up                       # start Postgres
npm run build                       # builds shared → api → web
npm run db:migrate                  # prisma migrate dev (creates tables)
npm run db:seed                     # demo practice with the 36-service template

npm run dev:api                     # http://localhost:4000  (GET /health)
npm run dev:web                     # http://localhost:3000
```

Tests and build do **not** need a database:

```bash
npm run build
npm test
```

### Key endpoints
| Method | Path | Purpose |
|---|---|---|
| GET | `/health` | Liveness |
| GET | `/api/template/services` | 36-service template |
| POST | `/api/businesses` / PUT `/api/businesses/:id/ownership` | Ownership info (audited) |
| POST | `/api/businesses/:id/practices` | Create practice (≤14/business), seeds template |
| GET/POST/PUT/DELETE | `/api/practices/:id/prices[/:itemId]` | Price editor (`?category=PARASITICIDE`) |
| POST | `/api/practices/:id/prices/import` | CSV import `{ csv, mapping?, preset?, dryRun? }` |
| GET | `/api/practices/:id/prices/export.csv` | CSV export |
| GET/POST | `/api/practices/:id/care-plans` | Pet care plans |
| GET | `/api/practices/:id/website-snippets` | JSON-LD, `<head>` snippet, homepage link, iframe |
| GET | `/api/practices/:id/reception.pdf` | Printable reception list |
| GET | `/api/practices/:id/rcvs-feed` | RCVS Find a Vet export (draft format) |
| GET | `/api/practices/:id/audit` | Change log |
| GET | `/public/:slug/prices` (`.json`) | Public price list page / data (link or embed) |

## MVP status

Done (scaffold):
- [x] Data model (Business, Practice, PriceItem, CarePlan, AuditLog) + seed
- [x] 36-service template, CSV import/export with generic mapping, JSON-LD/meta snippet, audit diff, RCVS feed, deadline calc — all unit tested
- [x] REST endpoints with transactional audit logging
- [x] Public price-list page + embed snippets, reception PDF
- [x] Admin pages for every feature

TODO (before selling):
- [ ] Reconcile the 36 services with the final CMA Order schedule; align RCVS feed with the RCVS spec
- [ ] Real auth + multi-tenancy (currently a single placeholder bearer token)
- [ ] PMS-specific CSV presets; import diff preview
- [ ] Prisma migrations committed; deployment (hosting, backups)
- [ ] Billing (setup fee + subscription), onboarding flow
- [ ] Homepage "1-click" link checker, WordPress plugin / JS widget, PDF branding + QR
- [ ] UK bank holidays in deadline calc; E2E/API integration tests against Postgres
