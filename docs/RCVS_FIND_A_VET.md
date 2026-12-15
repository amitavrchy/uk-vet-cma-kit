# RCVS Find a Vet export

## What the Order requires

Article 10(1) of the Order requires each Veterinary Business running a first-opinion practice (FOP) to give the RCVS,
for each FOP: (a) Basic Information, (b) Practice Information, (c) Price List, (d) Parasiticide Price List,
(e) Pet Care Plan Standard Information plus which parasiticides each plan includes, and (f) the public URL of each
page where (b)–(e) are published. Art 10(4) adds the Main Entity / group Trading Name where the business is part of a
group. Art 10(5) says submission is via the **RCVS Find a Vet Web Form** (or an alternative method the RCVS and CMA
approve). RCVS Undertakings para 4.1 says the form will have a "data input template" with specific data fields and must
let the business state the date from which the information is effective.

Timing: Article 10 applies 3 months after the RCVS has fully complied with para 4.1, or 22 Sep 2027, whichever is later.

## Status of the format: ASSUMED

**As of this release the RCVS has not published the Web Form's field specification, any bulk-upload format or any API.**
The kit therefore produces its own structured export. Nothing here is an official RCVS schema, and an RCVS bulk import
may need a different shape. The export is labelled `schemaVersion: "1.0-assumed"` with an explicit `status` note.

## Endpoints (authenticated, practice-scoped)

- `GET /api/practices/:id/rcvs.json` — full nested JSON
- `GET /api/practices/:id/rcvs.csv` — flat CSV with columns `section,item,field,value` (every JSON field flattened), for review or copy/paste into a form

## JSON shape (as built, `packages/shared/src/rcvs.ts`)

| Block | Content | Order reference |
|---|---|---|
| `schema`, `schemaVersion`, `status`, `generatedAt`, `effectiveFrom`, `practiceType` (`FOP`), `rcvsPracticeId` | Metadata. `effectiveFrom` defaults to the generation date and mirrors Undertakings 4.1 | Undertakings 4.1 |
| `basicInformation` | trading name, postal address, web address, email, telephone, opening hours, pet types treated | Art 10(1)(a) |
| `ownership` | legal name, company number, independent vs group, Main Entity name, group trading name, display name | Art 10(4) |
| `practiceInformation` | staff qualifications, PSS accreditations/awards + PSS info URL, OOH arrangement and outsourced provider | Art 10(1)(b), Art 6 |
| `priceList` | VAT flag, typical-case statement, mobile factors, items (Schedule category/code/name, variant, standard flag, status, per-band prices and OOH prices, duration, additional-animal price, `*` component flags, third-party provider) | Art 10(1)(c), Art 7 |
| `parasiticidePriceList` | advice statement, VMD register URL, items with all Art 8 fields | Art 10(1)(d), Art 8 |
| `petCarePlans` | included items with access counts, lifetime-once flag, timeframe, standalone price; monthly/annual price; cancellation terms; included parasiticides, advice statement, indicative 12-month parasiticide price; savings claim and comparison | Art 10(1)(e), Art 9 |
| `publicUrls` | public URLs of the practice-information, price-list, parasiticide and care-plan pages | Art 10(1)(f) |

## Assumptions to revisit when the RCVS publishes the form

1. Field names, nesting, enumerations and units are ours. Prices are integer pence including VAT (the RCVS may want pounds as decimals).
2. One submission per FOP; OOH Centres and Referral Centres (Art 10(2)–(3)) are not modelled.
3. Price items are keyed by Schedule 1 code and name; the RCVS may key on its own IDs.
4. `rcvsPracticeId` is a free-text optional field because the RCVS identifier format is unknown.
5. Pushing data to the RCVS automatically is **not implemented** — there is no API to target. Submission is manual until the RCVS says otherwise.
6. The public URLs assume the kit's hosted pages (`/public/:slug/...`) are the pages where the information is published. If you publish on your own site, replace them.

## Plan for when the spec lands

Map `buildRcvsExport` to the official field list (add a new `schemaVersion`), keep the old export for evidence,
and update the compliance checklist's Article 10 entries to match.
