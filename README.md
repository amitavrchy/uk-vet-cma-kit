# uk-vet-cma-kit — CMA Compliance Kit for UK independent vet practices

SaaS that helps **independent UK veterinary businesses (groups of ≤14 practices)** meet the CMA's
veterinary-market transparency remedies: one source of truth for the price list, parasiticide
prices, pet-care-plan info and ownership info → website widget, website metadata, printable
reception list and an RCVS *Find a Vet* feed, with a full change log.

> **Status: working MVP (v0.2.0).** Multi-tenant auth, the official 36-item Schedule 1 price list,
> parasiticides, pet care plans, ownership/practice info, CSV import with diff preview, audit trail,
> public pages/widget, reception PDF, RCVS export and a compliance dashboard are implemented and
> tested. Not yet production-hardened — see [MVP status](#mvp-status).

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
- Price-list editor with the **official 36 Schedule 1 items** (exact names, 5 categories)
- **CSV import/export** from the PMS (best-effort presets + column mapping, diff preview before applying)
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
- **Spec uncertainty**: the RCVS Find a Vet data format is not yet published (see `docs/RCVS_FIND_A_VET.md`).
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

## Features

- **Official price list** — the 36 services of Schedule 1 with exact names; species/weight bands (Art 7(2)(c)); variants with a standard option; OOH prices; `*` items with the 7 component checkboxes; `**` items with third-party provider + link; durations, additional-animal charge, care-plan link; "not offered"/"referred to third party"; typical-case statement.
- **Parasiticide price list** (Art 8) with all required fields, the advice statement, VMD register link, and a "Most Common Parasiticides" helper (≥100 units, else top 10).
- **Pet care plans** (Art 9) with Standard Information, parasiticide add-ons, savings claims and the required comparison excluding one-off items.
- **Ownership (Art 5) and practice information (Art 6)**, schema.org JSON-LD and `<head>` meta snippet.
- **Multi-tenant auth**: organisations → practices → users; roles OWNER, ADMIN, PRACTICE_MANAGER, VIEWER; email + password (bcrypt), httpOnly cookie sessions, logout, password change, invite links, login rate limiting, registration creating an organisation; tenant isolation on every API route; ≤14 practices per organisation.
- **CSV import/export** with presets (generic, RxWorks, Teleos, VetIT, Provet Cloud), validation, dry-run diff (added/changed/unchanged/removed/errors), transactional apply (audit source `csv`).
- **Audit trail** of every mutation (actor, time, before/after), filterable, CSV export.
- **Public pages** per practice slug, embeddable `widget.js`, iframe option, homepage link snippet, `prices.json`.
- **Reception PDF** (prices, parasiticides, care plans, ownership, checkboxes).
- **RCVS Find a Vet export** (JSON/CSV; format assumed).
- **Compliance dashboard** with deadline countdown (England & Wales bank holidays) and auto-evaluated checklist.
- **Billing stub** (Stripe, off by default).

## Stack

| Layer | Tech |
|---|---|
| Monorepo | npm workspaces, TypeScript 5 |
| Shared domain logic | `packages/shared` (pure TS, no runtime deps) |
| API | `apps/api` — Express + Prisma (PostgreSQL), pdfkit |
| Admin web | `apps/web` — Next.js 15 App Router + React 19 |
| Tests | Vitest (no DB required) |
| Local DB | Postgres via `docker-compose.yml` (container `uk-vet-cma-kit-postgres`) |

## Setup & run

Requirements: Node ≥ 20, npm ≥ 10, Docker (for Postgres).

```bash
npm install                         # also runs `prisma generate`
cp .env.example apps/api/.env       # API + Prisma read apps/api/.env
cp .env.example apps/web/.env.local # NEXT_PUBLIC_API_URL for the admin
npm run db:up                       # Postgres on host port 55432 (5432 is often taken locally)
npm run db:migrate                  # apply the committed migration(s)
npm run db:seed                     # demo data; safe to re-run (it resets the demo orgs)
npm run dev:api                     # http://localhost:4000  (GET /health)
npm run dev:web                     # http://localhost:3000
```

`npm run build` and `npm test` do not need a database.

### Environment variables (see `.env.example`)

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | Postgres URL; default points at `localhost:55432` |
| `API_PORT` | API port (4000) |
| `PUBLIC_BASE_URL` | Public API base URL, used in embeds, widget and RCVS export URLs |
| `WEB_BASE_URL` | Admin base URL, used in invite links |
| `CORS_ORIGINS` | Comma-separated origins allowed to call the API with cookies |
| `SESSION_TTL_DAYS`, `COOKIE_SECURE` | Session lifetime; set `COOKIE_SECURE=true` behind HTTPS |
| `SMTP_URL`, `MAIL_FROM` | Optional. Without SMTP the invite link is shown in the UI |
| `BILLING_ENABLED`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_SETUP`, `STRIPE_PRICE_MONTHLY` | Billing stub; disabled by default, no keys needed |
| `NEXT_PUBLIC_API_URL` | API URL used by the admin |

### Demo logins (seed data; all fictional)

Password for all: `DemoVets#2027`

| Email | Role | Access |
|---|---|---|
| `owner@demo.test` | OWNER | Both demo practices |
| `manager@demo.test` | PRACTICE_MANAGER | Meadow Vets only |
| `viewer@demo.test` | VIEWER | Meadow Vets only, read-only |
| `other@demo.test` | OWNER | A separate organisation, for checking tenant isolation |

Public demo pages: `http://localhost:4000/public/meadow-vets-demo/prices` (also `parasiticides`, `care-plans`, `practice-information`).
Change these credentials and never seed a production database.

## Endpoints

Public (no auth, `GET`, CORS `*`):

| Path | Purpose |
|---|---|
| `/health` | Liveness |
| `/public/:slug/{prices,parasiticides,care-plans,practice-information}` | Public pages (`?embed=1` for iframes) |
| `/public/:slug/fragment` | HTML fragment (`?sections=a,b`) |
| `/public/:slug/widget.js` | Embeddable script |
| `/public/:slug/prices.json` | Price list data |

Auth (`/auth`, cookie session): `POST register`, `login`, `logout`, `password`; `GET me`; `GET invite/:token`; `POST invite/:token/accept`.

Authenticated (`/api`, tenant-scoped, role-checked):

| Path | Purpose |
|---|---|
| `GET /dashboard` | Cross-practice compliance summary |
| `GET/PUT /organisation` | Ownership information |
| `GET/POST /practices`, `GET/PUT/DELETE /practices/:id` | Practices (≤14 per organisation) |
| `/practices/:id/prices[/:itemId]` | Price items; `GET export.csv`; `GET import/presets`; `POST import/preview`, `import/apply` |
| `/practices/:id/parasiticides`, `/practices/:id/care-plans` | CRUD |
| `GET /practices/:id/compliance` | Checklist and deadlines |
| `GET /practices/:id/rcvs.json`, `rcvs.csv` | RCVS export (assumed format) |
| `GET /practices/:id/reception.pdf` | Printable list |
| `GET /practices/:id/website` | JSON-LD, meta, embed and link snippets |
| `GET /audit`, `GET /audit/export.csv` | Change log |
| `/users` (+ `POST /users/invites`) | Team and invites (OWNER/ADMIN) |
| `GET /billing`, `POST /billing/checkout` | Billing status / checkout (disabled by default) |
| `POST /billing/webhook` | Stripe webhook stub (signature-checked if a secret is set) |

## Sources

All rules cite the CMA Order 2026 — see [docs/COMPLIANCE_SOURCES.md](docs/COMPLIANCE_SOURCES.md). The RCVS export format is documented in [docs/RCVS_FIND_A_VET.md](docs/RCVS_FIND_A_VET.md).

## Assumptions and limitations

- **Not legal advice.** The practice remains responsible for the accuracy of its prices and for manual obligations (premises signage, search/map listings, booking emails, Pet Owner Communications).
- **RCVS format is assumed** — the Find a Vet Web Form is unpublished; export is manual.
- **PMS CSV presets are best-effort guesses** from header names, not verified against real exports. Always review the diff preview.
- Bank holidays are an embedded England & Wales list for 2026–2028, not fetched live.
- Not modelled: OOH Centres, Referral Centres and Crematoria as their own businesses (Art 10(2)–(3)); region-specific mobile cremation prices (Art 7(6)); large-business deadlines.
- Without SMTP, invite links are shown in the UI rather than emailed.
- Stripe billing is a stub: it needs your own keys and price IDs and has not been run against live Stripe.
- No DB-backed integration tests yet; tests cover shared logic and API rendering/security helpers.
- Production hosting, backups, monitoring and a custom domain for public pages are not set up.

## MVP status

Done: items 1–15 of the completion brief (official template, parasiticides, care plans, ownership/practice info, auth and tenancy, CSV import with diff, audit, public pages/widget/PDF, RCVS export, compliance dashboard, billing stub, migration + seed, dependency audit, tests, docs).

Next: real PMS export samples to tighten presets, email delivery, DB integration tests, hosting and backups, a homepage link checker, WordPress plugin, PDF branding.
